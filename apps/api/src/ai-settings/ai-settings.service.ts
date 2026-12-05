import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  decryptSecret,
  encryptSecret,
  maskApiKey,
  resolveEncryptionKey,
} from './encryption.util.js';
import type { UpsertAiTierConfigDto } from './dto/upsert-ai-tier-config.dto.js';
import { getPrimaryAdminEmail } from '../common/auth/admin-config.js';

export type LowercaseTier = 'free' | 'premium';
export type PrismaTier = 'FREE' | 'PREMIUM';

interface AiTierConfigRow {
  tier: PrismaTier;
  modelId: string;
  apiKeyPreview: string | null;
  encryptedApiKey: string | null;
  encryptionIv: string | null;
  encryptionTag: string | null;
  validatedAt: Date | null;
  latencyMs: number | null;
}

export interface SanitizedAiTierConfig {
  tier: LowercaseTier;
  provider: 'gemini';
  modelId: string;
  apiKeyPreview: string | null;
  isConfigured: boolean;
  validatedAt: string | null;
  latencyMs: number | null;
  modelResponsePreview?: string | null;
}

export interface RuntimeAiConfig {
  tier: PrismaTier;
  provider: 'gemini';
  modelId: string;
  apiKey?: string;
  source: 'database' | 'env';
}

interface CacheEntry {
  config: RuntimeAiConfig;
  expiresAt: number;
}

const DEFAULT_MODELS: Record<PrismaTier, string> = {
  FREE: 'gemini-2.5-flash-lite',
  PREMIUM: 'gemini-2.5-pro',
};

const CACHE_TTL_MS = 60_000;

export function toPrismaTier(tier: string): PrismaTier {
  const normalized = tier.trim().toLowerCase();
  if (normalized === 'free') return 'FREE';
  if (normalized === 'premium') return 'PREMIUM';
  throw new BadRequestException(`Unsupported user tier "${tier}". Use "free" or "premium".`);
}

export function toLowercaseTier(tier: PrismaTier): LowercaseTier {
  return tier === 'PREMIUM' ? 'premium' : 'free';
}

@Injectable()
export class AiSettingsService {
  private readonly logger = new Logger(AiSettingsService.name);
  private readonly runtimeCache = new Map<PrismaTier, CacheEntry>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  private getMasterKey(): Buffer {
    try {
      const configured =
        this.configService.get<string>('SETTINGS_ENCRYPTION_KEY') ||
        process.env.SETTINGS_ENCRYPTION_KEY;
      return resolveEncryptionKey(configured);
    } catch (err: unknown) {
      throw new InternalServerErrorException(
        (err as Error)?.message || 'Encryption configuration error',
      );
    }
  }

  private sanitizeText(text: string, secret?: string): string {
    if (!text) return '';
    const trimmed = secret?.trim();
    return trimmed ? text.split(trimmed).join('[REDACTED]') : text;
  }

  async validateGeminiConnection(
    modelId: string,
    apiKey: string,
  ): Promise<{ latencyMs: number; replyPreview: string }> {
    const trimmedModel = modelId.trim();
    const trimmedKey = apiKey.trim();

    if (!trimmedModel || !/^gemini-[a-z0-9._-]+$/i.test(trimmedModel)) {
      throw new BadRequestException(
        'Only Gemini models starting with "gemini-" are currently supported.',
      );
    }
    if (!trimmedKey || trimmedKey.length < 12 || /\s/.test(trimmedKey)) {
      throw new BadRequestException(
        'A valid Google Gemini API key without whitespace is required.',
      );
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      trimmedModel,
    )}:generateContent`;

    const startedAt = Date.now();
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': trimmedKey,
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: 'Reply with OK' }] }],
          generationConfig: { maxOutputTokens: 8, temperature: 0 },
        }),
        signal: AbortSignal.timeout(15000),
      });

      const latencyMs = Math.max(1, Date.now() - startedAt);

      if (!response.ok) {
        let apiMessage = '';
        try {
          const json = (await response.json()) as {
            error?: { message?: string };
          };
          apiMessage = json.error?.message || '';
        } catch {
          apiMessage = await response.text().catch(() => '');
        }
        const safeMessage = this.sanitizeText(apiMessage, trimmedKey).slice(0, 220);

        if (response.status === 404) {
          throw new BadRequestException(
            `Model "${trimmedModel}" was not found on the Gemini API.`,
          );
        }
        throw new BadRequestException(
          safeMessage ||
            `Gemini model communication failed with HTTP ${response.status}.`,
        );
      }

      const payload = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      const replyPreview =
        payload.candidates?.[0]?.content?.parts?.[0]?.text?.trim().slice(0, 48) || '';

      if (!replyPreview) {
        throw new BadRequestException(
          'Gemini returned an empty response payload. Check model compatibility.',
        );
      }

      return { latencyMs, replyPreview };
    } catch (err: unknown) {
      if (err instanceof BadRequestException) {
        throw err;
      }
      if (err instanceof Error && err.name === 'AbortError') {
        throw new BadRequestException(
          'Validation timed out while waiting for Gemini to respond.',
        );
      }
      const msg = err instanceof Error ? err.message : 'Network failure';
      throw new BadRequestException(
        `Unable to communicate with Gemini model (${this.sanitizeText(msg, trimmedKey)}).`,
      );
    }
  }

  async getAdminConfigs(): Promise<Record<LowercaseTier, SanitizedAiTierConfig>> {
    const rows =
      (await this.prisma.aiTierConfig.findMany()) as AiTierConfigRow[];
    const byTier = new Map<PrismaTier, AiTierConfigRow>(
      rows.map((r: AiTierConfigRow) => [r.tier, r]),
    );

    return {
      free: this.toSanitized('FREE', byTier.get('FREE')),
      premium: this.toSanitized('PREMIUM', byTier.get('PREMIUM')),
    };
  }

  private toSanitized(
    tier: PrismaTier,
    row?: {
      modelId: string;
      apiKeyPreview: string | null;
      encryptedApiKey: string | null;
      validatedAt: Date | null;
      latencyMs: number | null;
    },
    replyPreview?: string | null,
  ): SanitizedAiTierConfig {
    return {
      tier: toLowercaseTier(tier),
      provider: 'gemini',
      modelId: row?.modelId || DEFAULT_MODELS[tier],
      apiKeyPreview: row?.apiKeyPreview ?? null,
      isConfigured: Boolean(row?.encryptedApiKey && row?.validatedAt),
      validatedAt: row?.validatedAt ? row.validatedAt.toISOString() : null,
      latencyMs: row?.latencyMs ?? null,
      ...(replyPreview !== undefined ? { modelResponsePreview: replyPreview } : {}),
    };
  }

  async upsertTierConfig(
    adminEmail: string | undefined,
    tierParam: string,
    dto: UpsertAiTierConfigDto,
  ): Promise<SanitizedAiTierConfig> {
    const tier = toPrismaTier(tierParam);
    const existing = await this.prisma.aiTierConfig.findUnique({
      where: { tier },
    });

    const masterKey = this.getMasterKey();
    let effectivePlainKey = dto.apiKey?.trim() || '';

    if (!effectivePlainKey) {
      if (
        existing?.encryptedApiKey &&
        existing.encryptionIv &&
        existing.encryptionTag
      ) {
        effectivePlainKey = decryptSecret(
          {
            ciphertext: existing.encryptedApiKey,
            iv: existing.encryptionIv,
            tag: existing.encryptionTag,
          },
          masterKey,
        );
      } else {
        throw new BadRequestException(
          'Gemini API key is required when configuring a tier for the first time.',
        );
      }
    }

    const { latencyMs, replyPreview } = await this.validateGeminiConnection(
      dto.modelId,
      effectivePlainKey,
    );

    const encrypted = encryptSecret(effectivePlainKey, masterKey);
    const apiKeyPreview = maskApiKey(effectivePlainKey);
    const validatedAt = new Date();

    const saved = await this.prisma.aiTierConfig.upsert({
      where: { tier },
      create: {
        tier,
        provider: 'GEMINI',
        modelId: dto.modelId.trim(),
        encryptedApiKey: encrypted.ciphertext,
        encryptionIv: encrypted.iv,
        encryptionTag: encrypted.tag,
        apiKeyPreview,
        validatedAt,
        latencyMs,
        updatedByEmail:
          adminEmail || getPrimaryAdminEmail(this.configService) || 'admin',
      },
      update: {
        provider: 'GEMINI',
        modelId: dto.modelId.trim(),
        encryptedApiKey: encrypted.ciphertext,
        encryptionIv: encrypted.iv,
        encryptionTag: encrypted.tag,
        apiKeyPreview,
        validatedAt,
        latencyMs,
        updatedByEmail:
          adminEmail || getPrimaryAdminEmail(this.configService) || 'admin',
      },
    });

    this.runtimeCache.delete(tier);
    this.logger.log(
      `Admin updated Gemini configuration for ${tier} tier (model: ${saved.modelId}, latency: ${latencyMs}ms).`,
    );

    return this.toSanitized(tier, saved, replyPreview);
  }

  async resolveRuntimeConfigForUser(userId: string): Promise<RuntimeAiConfig> {
    let tier: PrismaTier = 'FREE';
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { tier: true },
      });
      if (user?.tier === 'PREMIUM') {
        tier = 'PREMIUM';
      }
    } catch {
      tier = 'FREE';
    }

    return this.resolveRuntimeConfigForTier(tier);
  }

  async resolveRuntimeConfigForTier(tier: PrismaTier): Promise<RuntimeAiConfig> {
    const cached = this.runtimeCache.get(tier);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.config;
    }

    try {
      const row = await this.prisma.aiTierConfig.findUnique({
        where: { tier },
      });

      if (
        row?.encryptedApiKey &&
        row.encryptionIv &&
        row.encryptionTag
      ) {
        const masterKey = this.getMasterKey();
        const decryptedKey = decryptSecret(
          {
            ciphertext: row.encryptedApiKey,
            iv: row.encryptionIv,
            tag: row.encryptionTag,
          },
          masterKey,
        );
        const resolved: RuntimeAiConfig = {
          tier,
          provider: 'gemini',
          modelId: row.modelId,
          apiKey: decryptedKey,
          source: 'database',
        };
        this.runtimeCache.set(tier, {
          config: resolved,
          expiresAt: Date.now() + CACHE_TTL_MS,
        });
        return resolved;
      }
    } catch (err: unknown) {
      this.logger.warn(
        `Falling back to environment Gemini configuration for ${tier} tier: ${(err as Error)?.message}`,
      );
    }

    const envKey =
      this.configService.get<string>('GEMINI_API_KEY') ||
      process.env.GEMINI_API_KEY;
    const envModel =
      this.configService.get<string>('GEMINI_MODEL') ||
      process.env.GEMINI_MODEL ||
      DEFAULT_MODELS[tier];

    return {
      tier,
      provider: 'gemini',
      modelId: envModel,
      apiKey: envKey,
      source: 'env',
    };
  }
}
