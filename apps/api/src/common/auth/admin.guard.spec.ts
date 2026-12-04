import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { AdminGuard } from './admin.guard.js';

describe('AdminGuard', () => {
  let guard: AdminGuard;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      user: {
        findUnique: vi.fn(),
      },
    };
    guard = new AdminGuard(mockPrisma as unknown as PrismaService);
  });

  it('allows neerajramachandran30@gmail.com / ADMIN users', async () => {
    const req: any = { user: { id: 'admin-1' } };
    const ctx = {
      switchToHttp: () => ({ getRequest: () => req }),
    } as unknown as ExecutionContext;

    mockPrisma.user.findUnique.mockResolvedValue({
      email: 'neerajramachandran30@gmail.com',
      role: 'ADMIN',
    });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(req.user.email).toBe('neerajramachandran30@gmail.com');
  });

  it('rejects standard non-admin users with ForbiddenException', async () => {
    const req: any = { user: { id: 'user-1' } };
    const ctx = {
      switchToHttp: () => ({ getRequest: () => req }),
    } as unknown as ExecutionContext;

    mockPrisma.user.findUnique.mockResolvedValue({
      email: 'user@example.com',
      role: 'USER',
    });

    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });
});
