import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { AdminGuard } from './admin.guard.js';

describe('AdminGuard', () => {
  let guard: AdminGuard;
  let mockPrisma: any;
  const originalAdminEmail = process.env.ADMIN_EMAIL;
  const originalAdminEmails = process.env.ADMIN_EMAILS;

  beforeEach(() => {
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_EMAILS;
    mockPrisma = {
      user: {
        findUnique: vi.fn(),
      },
    };
    guard = new AdminGuard(mockPrisma as unknown as PrismaService);
  });

  afterEach(() => {
    if (originalAdminEmail === undefined) {
      delete process.env.ADMIN_EMAIL;
    } else {
      process.env.ADMIN_EMAIL = originalAdminEmail;
    }
    if (originalAdminEmails === undefined) {
      delete process.env.ADMIN_EMAILS;
    } else {
      process.env.ADMIN_EMAILS = originalAdminEmails;
    }
  });

  it('allows users with database role ADMIN', async () => {
    const req: any = { user: { id: 'admin-1' } };
    const ctx = {
      switchToHttp: () => ({ getRequest: () => req }),
    } as unknown as ExecutionContext;

    mockPrisma.user.findUnique.mockResolvedValue({
      email: 'admin@example.com',
      role: 'ADMIN',
    });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(req.user.email).toBe('admin@example.com');
  });

  it('allows users matching ADMIN_EMAIL from environment configuration', async () => {
    process.env.ADMIN_EMAIL = 'maintainer@example.com';

    const req: any = { user: { id: 'admin-env-1' } };
    const ctx = {
      switchToHttp: () => ({ getRequest: () => req }),
    } as unknown as ExecutionContext;

    mockPrisma.user.findUnique.mockResolvedValue({
      email: 'maintainer@example.com',
      role: 'USER',
    });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(req.user.email).toBe('maintainer@example.com');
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
