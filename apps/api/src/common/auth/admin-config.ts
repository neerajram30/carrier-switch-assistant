export interface EnvReader {
  get<T = string>(key: string): T | undefined;
}

export function normalizeEmail(email?: string | null): string {
  return (email || '').trim().toLowerCase();
}

/**
 * Splits a comma/semicolon-separated list of admin emails into unique, normalized lowercase strings.
 */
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
 * Resolves configured administrator emails from environment variables (`ADMIN_EMAILS`, `ADMIN_EMAIL`).
 */
export function getConfiguredAdminEmails(configReader?: EnvReader): string[] {
  const multi =
    configReader?.get<string>('ADMIN_EMAILS') ?? process.env.ADMIN_EMAILS;
  const single =
    configReader?.get<string>('ADMIN_EMAIL') ?? process.env.ADMIN_EMAIL;

  const combined = new Set<string>([
    ...parseAdminEmails(multi),
    ...parseAdminEmails(single),
  ]);

  return Array.from(combined);
}

export function getPrimaryAdminEmail(configReader?: EnvReader): string | null {
  const list = getConfiguredAdminEmails(configReader);
  return list[0] ?? null;
}

export function isConfiguredAdminEmail(
  email?: string | null,
  configReader?: EnvReader,
): boolean {
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  return getConfiguredAdminEmails(configReader).includes(normalized);
}
