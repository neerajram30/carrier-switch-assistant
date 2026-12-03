export const ADMIN_EMAIL = 'neerajramachandran30@gmail.com';

export type UserRole = 'admin' | 'user';
export type UserTier = 'free' | 'premium';

export function normalizeEmail(email?: string | null): string {
  return (email || '').trim().toLowerCase();
}

export function isAdminEmail(email?: string | null): boolean {
  return normalizeEmail(email) === ADMIN_EMAIL;
}

export function resolveUserRole(
  email?: string | null,
  explicitRole?: string | null,
): UserRole {
  if (explicitRole === 'admin' || isAdminEmail(email)) {
    return 'admin';
  }
  return 'user';
}

export function isAdminUser(
  user?: { email?: string | null; role?: string | null } | null,
): boolean {
  if (!user) return false;
  return user.role === 'admin' || isAdminEmail(user.email);
}
