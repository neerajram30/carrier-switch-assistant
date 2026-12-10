import { beforeEach, describe, expect, it, vi } from 'vitest';
import DashboardSettingsRedirect from '@/app/dashboard/settings/page';
import SettingsRoute, { generateMetadata } from '@/app/settings/page';

const { mockAuth } = vi.hoisted(() => ({ mockAuth: vi.fn() }));

vi.mock('@/auth', () => ({ auth: mockAuth }));
vi.mock('@/components/DashboardLayout', () => ({ default: () => null }));
vi.mock('@/features/settings/SettingsPage', () => ({ SettingsPage: () => null }));

describe('Settings routes', () => {
  beforeEach(() => {
    mockAuth.mockReset();
  });

  it.each([
    ['signed-out visitor', null],
    ['free user', { user: { role: 'user', tier: 'free' } }],
    ['premium user', { user: { role: 'user', tier: 'premium' } }],
    ['session without a role', { user: { email: 'owner@example.com' } }],
  ])('returns not found for a %s', async (_visitor, session) => {
    mockAuth.mockResolvedValue(session);
    const notFound = { digest: 'NEXT_HTTP_ERROR_FALLBACK;404' };

    await expect(SettingsRoute()).rejects.toMatchObject(notFound);
    await expect(generateMetadata()).rejects.toMatchObject(notFound);
    await expect(DashboardSettingsRedirect()).rejects.toMatchObject(notFound);
  });

  it('shows Settings to an admin and redirects the legacy route', async () => {
    mockAuth.mockResolvedValue({ user: { role: 'admin' } });

    await expect(SettingsRoute()).resolves.toBeTruthy();
    await expect(generateMetadata()).resolves.toMatchObject({
      title: 'Settings | Career Switch Assistant',
    });
    await expect(DashboardSettingsRedirect()).rejects.toMatchObject({
      digest: expect.stringContaining('NEXT_REDIRECT;replace;/settings;'),
    });
  });
});
