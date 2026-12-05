import { ForbiddenException, Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';
import { isConfiguredAdminEmail } from '../common/auth/admin-config.js';
import type { PrismaTier } from './ai-settings.service.js';

export const FREE_RESUME_EXTRACTION_LIMIT = 3;
export const FREE_ROADMAP_GENERATION_LIMIT = 2;

export type AiQuotaAction =
  | 'RESUME_EXTRACTION'
  | 'PROMPT_ANALYSIS'
  | 'CAREER_PATHS'
  | 'ROADMAP_GENERATION';

export interface UserQuotaStatus {
  tier: 'free' | 'premium';
  role: 'user' | 'admin';
  resumeExtractionsUsed: number;
  resumeExtractionsLimit: number | null;
  resumeExtractionsRemaining: number | null;
  roadmapGenerationsUsed: number;
  roadmapGenerationsLimit: number | null;
  roadmapGenerationsRemaining: number | null;
}

export interface QuotaReservationResult {
  reserved: boolean;
  tier: PrismaTier;
  role: 'USER' | 'ADMIN';
}

@Injectable()
export class AiQuotaService {
  private readonly logger = new Logger(AiQuotaService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly configService?: ConfigService,
  ) {}

  private isExemptFromFreeQuota(user: {
    email?: string | null;
    role?: string | null;
    tier?: string | null;
  }): boolean {
    return (
      user.role === 'ADMIN' ||
      isConfiguredAdminEmail(user.email, this.configService) ||
      user.tier === 'PREMIUM'
    );
  }

  async getQuotaStatus(userId: string): Promise<UserQuotaStatus> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        email: true,
        role: true,
        tier: true,
        resumeExtractionsUsed: true,
        roadmapGenerationsUsed: true,
      },
    });

    const role =
      user?.role === 'ADMIN' ||
      isConfiguredAdminEmail(user?.email, this.configService)
        ? 'admin'
        : 'user';
    const tier = user?.tier === 'PREMIUM' ? 'premium' : 'free';
    const isUnlimited = role === 'admin' || tier === 'premium';
    const resumeUsed = user?.resumeExtractionsUsed ?? 0;
    const roadmapUsed = user?.roadmapGenerationsUsed ?? 0;

    return {
      tier,
      role,
      resumeExtractionsUsed: resumeUsed,
      resumeExtractionsLimit: isUnlimited ? null : FREE_RESUME_EXTRACTION_LIMIT,
      resumeExtractionsRemaining: isUnlimited
        ? null
        : Math.max(0, FREE_RESUME_EXTRACTION_LIMIT - resumeUsed),
      roadmapGenerationsUsed: roadmapUsed,
      roadmapGenerationsLimit: isUnlimited ? null : FREE_ROADMAP_GENERATION_LIMIT,
      roadmapGenerationsRemaining: isUnlimited
        ? null
        : Math.max(0, FREE_ROADMAP_GENERATION_LIMIT - roadmapUsed),
    };
  }

  async reserveResumeExtraction(userId: string): Promise<QuotaReservationResult> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        role: true,
        tier: true,
      },
    });

    if (!user) {
      return { reserved: false, tier: 'FREE', role: 'USER' };
    }

    if (this.isExemptFromFreeQuota(user)) {
      return {
        reserved: false,
        tier: user.tier === 'PREMIUM' ? 'PREMIUM' : 'FREE',
        role: user.role === 'ADMIN' ? 'ADMIN' : 'USER',
      };
    }

    // Atomic conditional increment prevents concurrent requests from exceeding the Free cap.
    const updated = await this.prisma.user.updateMany({
      where: {
        id: userId,
        tier: 'FREE',
        resumeExtractionsUsed: { lt: FREE_RESUME_EXTRACTION_LIMIT },
      },
      data: {
        resumeExtractionsUsed: { increment: 1 },
      },
    });

    if (updated.count === 0) {
      throw new ForbiddenException({
        code: 'FREE_RESUME_EXTRACTION_LIMIT_REACHED',
        message: `Free Plan limit reached (${FREE_RESUME_EXTRACTION_LIMIT}/${FREE_RESUME_EXTRACTION_LIMIT} AI resume extractions used: 1 onboarding + 2 re-uploads). Manual profile editing and progress tracking remain unlimited, or upgrade to Premium.`,
        limit: FREE_RESUME_EXTRACTION_LIMIT,
        used: FREE_RESUME_EXTRACTION_LIMIT,
        remaining: 0,
      });
    }

    return { reserved: true, tier: 'FREE', role: 'USER' };
  }

  async refundResumeExtraction(userId: string): Promise<void> {
    try {
      await this.prisma.user.updateMany({
        where: {
          id: userId,
          resumeExtractionsUsed: { gt: 0 },
        },
        data: {
          resumeExtractionsUsed: { decrement: 1 },
        },
      });
    } catch (err: unknown) {
      this.logger.warn(
        `Could not refund resume extraction quota for user "${userId}": ${(err as Error)?.message}`,
      );
    }
  }

  async reserveRoadmapGeneration(userId: string): Promise<QuotaReservationResult> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        role: true,
        tier: true,
      },
    });

    if (!user) {
      return { reserved: false, tier: 'FREE', role: 'USER' };
    }

    if (this.isExemptFromFreeQuota(user)) {
      return {
        reserved: false,
        tier: user.tier === 'PREMIUM' ? 'PREMIUM' : 'FREE',
        role: user.role === 'ADMIN' ? 'ADMIN' : 'USER',
      };
    }

    const updated = await this.prisma.user.updateMany({
      where: {
        id: userId,
        tier: 'FREE',
        roadmapGenerationsUsed: { lt: FREE_ROADMAP_GENERATION_LIMIT },
      },
      data: {
        roadmapGenerationsUsed: { increment: 1 },
      },
    });

    if (updated.count === 0) {
      throw new ForbiddenException({
        code: 'FREE_ROADMAP_LIMIT_REACHED',
        message: `Free Plan limit reached (${FREE_ROADMAP_GENERATION_LIMIT}/${FREE_ROADMAP_GENERATION_LIMIT} AI roadmaps generated). You can continue tracking your existing roadmaps or upgrade to Premium.`,
        limit: FREE_ROADMAP_GENERATION_LIMIT,
        used: FREE_ROADMAP_GENERATION_LIMIT,
        remaining: 0,
      });
    }

    return { reserved: true, tier: 'FREE', role: 'USER' };
  }

  async refundRoadmapGeneration(userId: string): Promise<void> {
    try {
      await this.prisma.user.updateMany({
        where: {
          id: userId,
          roadmapGenerationsUsed: { gt: 0 },
        },
        data: {
          roadmapGenerationsUsed: { decrement: 1 },
        },
      });
    } catch (err: unknown) {
      this.logger.warn(
        `Could not refund roadmap generation quota for user "${userId}": ${(err as Error)?.message}`,
      );
    }
  }

  async recordUsageEvent(params: {
    userId: string;
    action: AiQuotaAction;
    tier: PrismaTier;
    modelId: string;
    status: 'SUCCEEDED' | 'FAILED' | 'REFUNDED';
  }): Promise<void> {
    try {
      await this.prisma.aiUsageEvent.create({
        data: {
          userId: params.userId,
          action: params.action,
          tier: params.tier,
          modelId: params.modelId,
          status: params.status,
        },
      });
    } catch (err: unknown) {
      this.logger.warn(
        `Could not record AI usage event (${params.action}): ${(err as Error)?.message}`,
      );
    }
  }
}
