import { ConfigService } from '@nestjs/config';
import { expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';

it('registers the bootstrap email as a regular user through public signup', async () => {
  const email = 'maintainer@example.com';
  const create = vi.fn().mockImplementation(async ({ data }) => ({ ...data, id: 'new-user' }));
  const prisma = { user: { findUnique: vi.fn().mockResolvedValue(null), create } };
  const config = new ConfigService({ ADMIN_EMAIL: email, AUTH_SECRET: 'unit-test-only-signing-secret-for-auth' });
  const service = new AuthService(prisma as unknown as PrismaService, config);

  const response = await service.register({ email, password: 'test-password-example' });

  expect(create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ role: 'USER' }) }));
  expect(response.user.role).toBe('user');
  expect(service.verifyToken(response.accessToken).role).toBe('user');
});
