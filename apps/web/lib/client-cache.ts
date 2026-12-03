/**
 * Lightweight SPA-session client cache backed by an in-memory Map and validated
 * against a `sessionStorage` epoch key.
 *
 * - Keeps SSR hydration 100% deterministic (in-memory Map is empty on SSR &
 *   initial fresh page load, avoiding server/client hydration mismatches).
 * - Eliminates redundant loading skeletons when navigating back to already-loaded
 *   pages within the same browser session.
 * - Automatically invalidates if `sessionStorage` is cleared (logout, tests).
 */

const EPOCH_KEY = 'csa_client_cache_epoch';
const memoryCache = new Map<string, unknown>();
let currentEpoch: string | null = null;

function ensureEpoch(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const storedEpoch = window.sessionStorage.getItem(EPOCH_KEY);
    if (!storedEpoch) {
      memoryCache.clear();
      currentEpoch = null;
      return null;
    }
    if (currentEpoch !== storedEpoch) {
      memoryCache.clear();
      currentEpoch = storedEpoch;
    }
    return storedEpoch;
  } catch {
    return null;
  }
}

export function readClientCache<T>(key: string): T | null {
  if (!ensureEpoch()) return null;
  if (!memoryCache.has(key)) return null;
  return memoryCache.get(key) as T;
}

export function writeClientCache<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    let epoch = window.sessionStorage.getItem(EPOCH_KEY);
    if (!epoch) {
      epoch = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      window.sessionStorage.setItem(EPOCH_KEY, epoch);
    }
    currentEpoch = epoch;
    memoryCache.set(key, value);
  } catch {
    // Ignore storage quota / restricted environment errors
  }
}

export function invalidateClientCache(prefixOrKey?: string): void {
  if (!prefixOrKey) {
    memoryCache.clear();
    currentEpoch = null;
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.removeItem(EPOCH_KEY);
      } catch {
        // ignore
      }
    }
    return;
  }

  for (const key of Array.from(memoryCache.keys())) {
    if (key === prefixOrKey || key.startsWith(prefixOrKey)) {
      memoryCache.delete(key);
    }
  }
}
