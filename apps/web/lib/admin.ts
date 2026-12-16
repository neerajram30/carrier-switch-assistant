export type UserRole = 'admin' | 'user';
export type UserTier = 'free' | 'premium';

export function resolveUserRole(role?: string | null): UserRole {
  return role === 'admin' ? 'admin' : 'user';
}

export function isAdminUser(user?: { role?: string | null } | null): boolean {
  return resolveUserRole(user?.role) === 'admin';
}
