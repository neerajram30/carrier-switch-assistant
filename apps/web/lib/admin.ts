export type UserRole = 'admin' | 'user';
export type UserTier = 'free' | 'premium';

function normalizeEmail(email?: string | null): string {
  return (email || '').trim().toLowerCase();
}

function parseAdminEmails(raw?: string | null): string[] {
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

export function isAdminEmail(email?: string | null): boolean {
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  return (
    parseAdminEmails(process.env.ADMIN_EMAILS).includes(normalized) ||
    parseAdminEmails(process.env.ADMIN_EMAIL).includes(normalized)
  );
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
