const DEFAULT_WEB_ORIGIN = 'http://localhost:3000';

export function parseAllowedOrigins(rawOrigin?: string): string[] {
  if (!rawOrigin || !rawOrigin.trim()) {
    return [DEFAULT_WEB_ORIGIN];
  }

  const origins = rawOrigin
    .split(',')
    .map((entry) => entry.trim().replace(/\/+$/, ''))
    .filter((entry) => entry.length > 0);

  return origins.length > 0 ? origins : [DEFAULT_WEB_ORIGIN];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function isOriginAllowed(
  requestOrigin: string,
  allowedOrigins: string[],
): boolean {
  const normalizedRequest = requestOrigin.trim().replace(/\/+$/, '');

  return allowedOrigins.some((pattern) => {
    if (!pattern.includes('*')) {
      return normalizedRequest === pattern;
    }

    const regexPattern = pattern.split('*').map(escapeRegExp).join('[^/]+');
    const regex = new RegExp(`^${regexPattern}$`);
    return regex.test(normalizedRequest);
  });
}

export function createCorsOriginValidator(rawOrigin?: string) {
  const allowedOrigins = parseAllowedOrigins(rawOrigin);

  return (
    origin: string | undefined,
    callback: (err: Error | null, allow?: boolean) => void,
  ) => {
    if (!origin) {
      callback(null, true);
      return;
    }

    if (isOriginAllowed(origin, allowedOrigins)) {
      callback(null, true);
      return;
    }

    callback(new Error(`Origin "${origin}" is not allowed by CORS`));
  };
}
