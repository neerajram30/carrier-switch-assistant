import { ForbiddenException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import {
  AiQuotaService,
  FREE_RESUME_EXTRACTION_LIMIT,
  FREE_ROADMAP_GENERATION_LIMIT,
} from './ai-quota.service.js';

describe('AiQuotaService', () => {
  let service: AiQuotaService;
  let mockPrisma: any;

  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma = {
      user: {
        findUnique: vi.fn(),
        updateMany: vi.fn(),
      },
      aiUsageEvent: {
        create: vi.fn(),
      },
    };
    service = new AiQuotaService(mockPrisma as unknown as PrismaService);
  });

  it('allows up to 3 resume extractions for FREE users and blocks the 4th atomically', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'free-user-1',
      email: 'free@example.com',
      role: 'USER',
      tier: 'FREE',
    });
    mockPrisma.user.updateMany.mockResolvedValueOnce({ count: 1 });

    const okResult = await service.reserveResumeExtraction('free-user-1');
    expect(okResult).toEqual({ reserved: true, tier: 'FREE', role: 'USER' });
    expect(mockPrisma.user.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'free-user-1',
        tier: 'FREE',
        resumeExtractionsUsed: { lt: FREE_RESUME_EXTRACTION_LIMIT },
      },
      data: {
        resumeExtractionsUsed: { increment: 1 },
      },
    });

    mockPrisma.user.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      service.reserveResumeExtraction('free-user-1'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('exempts ADMIN (neerajramachandran30@gmail.com) and PREMIUM users from Free limits', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 'admin-1',
      email: 'neerajramachandran30@gmail.com',
      role: 'ADMIN',
      tier: 'FREE',
    });

    const adminRes = await service.reserveResumeExtraction('admin-1');
    expect(adminRes.reserved).toBe(false);
    expect(mockPrisma.user.updateMany).not.toHaveBeenCalled();

    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 'prem-1',
      email: 'pro@example.com',
      role: 'USER',
      tier: 'PREMIUM',
    });

    const premRes = await service.reserveResumeExtraction('prem-1');
    expect(premRes.reserved).toBe(false);
    expect(mockPrisma.user.updateMany).not.toHaveBeenCalled();
  });

  it('refunds resume extraction quota on failure or non-AI fallback', async () => {
    mockPrisma.user.updateMany.mockResolvedValue({ count: 1 });
    await service.refundResumeExtraction('free-user-1');
    expect(mockPrisma.user.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'free-user-1',
        resumeExtractionsUsed: { gt: 0 },
      },
      data: {
        resumeExtractionsUsed: { decrement: 1 },
      },
    });
  });

  it('reports remaining quotas accurately for Free vs Premium users', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      email: 'free@example.com',
      role: 'USER',
      tier: 'FREE',
      resumeExtractionsUsed: 1,
      roadmapGenerationsUsed: 1,
    });

    const freeQuota = await service.getQuotaStatus('free-user-1');
    expect(freeQuota).toEqual({
      tier: 'free',
      role: 'user',
      resumeExtractionsUsed: 1,
      resumeExtractionsLimit: FREE_RESUME_EXTRACTION_LIMIT,
      resumeExtractionsRemaining: 2,
      roadmapGenerationsUsed: 1,
      roadmapGenerationsLimit: FREE_ROADMAP_GENERATION_LIMIT,
      roadmapGenerationsRemaining: 1,
    });
  });
});
