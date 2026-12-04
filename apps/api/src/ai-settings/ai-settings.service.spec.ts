import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { ADMIN_EMAIL, AiSettingsService } from './ai-settings.service.js';

describe('AiSettingsService', () => {
  let service: AiSettingsService;
  let mockPrisma: any;
  let mockConfigService: any;

  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma = {
      aiTierConfig: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        upsert: vi.fn(),
      },
      user: {
        findUnique: vi.fn(),
      },
    };
    mockConfigService = {
      get: vi.fn((key: string) => {
        if (key === 'SETTINGS_ENCRYPTION_KEY') {
          return '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
        }
        if (key === 'GEMINI_API_KEY') return 'env-fallback-key';
        if (key === 'GEMINI_MODEL') return 'gemini-2.5-flash';
        return undefined;
      }),
    };

    service = new AiSettingsService(
      mockPrisma as unknown as PrismaService,
      mockConfigService as unknown as ConfigService,
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('validates live Gemini communication, encrypts key, and persists tier config', async () => {
    mockPrisma.aiTierConfig.findUnique.mockResolvedValue(null);
    mockPrisma.aiTierConfig.upsert.mockImplementation(async ({ create }: any) => ({
      ...create,
    }));

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: 'OK' }] } }],
      }),
    });
    vi.stubGlobal('fetch', mockFetch);

    const saved = await service.upsertTierConfig(ADMIN_EMAIL, 'premium', {
      provider: 'gemini',
      modelId: 'gemini-2.5-pro',
      apiKey: 'AIzaSyPremiumSecretKey1234',
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toContain('models/gemini-2.5-pro:generateContent');
    expect(init.headers['x-goog-api-key']).toBe('AIzaSyPremiumSecretKey1234');

    expect(saved.tier).toBe('premium');
    expect(saved.modelId).toBe('gemini-2.5-pro');
    expect(saved.isConfigured).toBe(true);
    expect(saved.apiKeyPreview).toBe('AIza••••1234');
    expect(saved.modelResponsePreview).toBe('OK');

    const persistedArg = mockPrisma.aiTierConfig.upsert.mock.calls[0][0].create;
    expect(persistedArg.encryptedApiKey).not.toBe('AIzaSyPremiumSecretKey1234');
    expect(persistedArg.encryptionIv).toBeTruthy();
    expect(persistedArg.encryptionTag).toBeTruthy();

    // Now resolve runtime config for a PREMIUM user and ensure it decrypts properly
    mockPrisma.user.findUnique.mockResolvedValue({ tier: 'PREMIUM' });
    mockPrisma.aiTierConfig.findUnique.mockResolvedValue(persistedArg);

    const runtime = await service.resolveRuntimeConfigForUser('user-prem-1');
    expect(runtime.tier).toBe('PREMIUM');
    expect(runtime.modelId).toBe('gemini-2.5-pro');
    expect(runtime.apiKey).toBe('AIzaSyPremiumSecretKey1234');
    expect(runtime.source).toBe('database');
  });

  it('rejects non-gemini models and never leaks API key on failed validation', async () => {
    await expect(
      service.validateGeminiConnection('gpt-4o', 'AIzaSySecret123456'),
    ).rejects.toThrow(BadRequestException);

    const secret = 'AIzaSySecretLeakGuard999';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({
          error: { message: `Invalid key ${secret}` },
        }),
      }),
    );

    try {
      await service.validateGeminiConnection('gemini-2.5-flash', secret);
      expect.unreachable();
    } catch (err: any) {
      expect(err).toBeInstanceOf(BadRequestException);
      expect(err.message).toContain('[REDACTED]');
      expect(err.message).not.toContain(secret);
    }
  });
});
