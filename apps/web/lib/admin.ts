export type UserRole = 'admin' | 'user';
export type UserTier = 'free' | 'premium';

export function normalizeEmail(email?: string | null): string {
  return (email || '').trim().toLowerCase();
}

export function parseAdminEmails(raw?: string | null): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  for (const part of raw.split(/[,;\s]+/)) {
    const normalized = normalizeEmail(part);
    if (normalized && normalized.includes('@')) {
      seen.add(normalized);
    }
  }
  return Array.from(seen);
}

/**
 * Resolves configured administrator emails from environment variables.
 * - Client-side: reads NEXT_PUBLIC_ADMIN_EMAILS / NEXT_PUBLIC_ADMIN_EMAIL.
 * - Server-side: also reads ADMIN_EMAILS / ADMIN_EMAIL.
 */
export function getConfiguredAdminEmails(): string[] {
  const combined = new Set<string>([
    ...parseAdminEmails(process.env.NEXT_PUBLIC_ADMIN_EMAILS),
    ...parseAdminEmails(process.env.NEXT_PUBLIC_ADMIN_EMAIL),
    ...parseAdminEmails(process.env.ADMIN_EMAILS),
    ...parseAdminEmails(process.env.ADMIN_EMAIL),
  ]);
  return Array.from(combined);
}

export function getPrimaryAdminEmail(): string | null {
  return getConfiguredAdminEmails()[0] ?? null;
}

export function isAdminEmail(email?: string | null): boolean {
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  return getConfiguredAdminEmails().includes(normalized);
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
