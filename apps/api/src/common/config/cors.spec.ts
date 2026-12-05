import { describe, expect, it, vi } from 'vitest';
import {
  createCorsOriginValidator,
  isOriginAllowed,
  parseAllowedOrigins,
} from './cors.js';

describe('CORS origin configuration', () => {
  it('defaults to http://localhost:3000 when WEB_ORIGIN is empty', () => {
    expect(parseAllowedOrigins(undefined)).toEqual(['http://localhost:3000']);
    expect(parseAllowedOrigins('   ')).toEqual(['http://localhost:3000']);
  });

  it('parses comma-separated origins and strips trailing slashes', () => {
    expect(
      parseAllowedOrigins(
        'https://app.example.com/, https://staging.example.com , http://localhost:3000/',
      ),
    ).toEqual([
      'https://app.example.com',
      'https://staging.example.com',
      'http://localhost:3000',
    ]);
  });

  it('matches exact origins and wildcard subdomains', () => {
    const allowed = ['https://app.example.com', 'https://*.vercel.app'];
    expect(isOriginAllowed('https://app.example.com', allowed)).toBe(true);
    expect(isOriginAllowed('https://preview-123.vercel.app', allowed)).toBe(
      true,
    );
    expect(isOriginAllowed('https://evil.com', allowed)).toBe(false);
    expect(isOriginAllowed('https://evil.vercel.app.attacker.com', allowed)).toBe(
      false,
    );
  });

  it('allows requests without Origin header and rejects disallowed origins via callback', () => {
    const validator = createCorsOriginValidator('https://app.example.com');

    const cbNoOrigin = vi.fn();
    validator(undefined, cbNoOrigin);
    expect(cbNoOrigin).toHaveBeenCalledWith(null, true);

    const cbValid = vi.fn();
    validator('https://app.example.com', cbValid);
    expect(cbValid).toHaveBeenCalledWith(null, true);

    const cbInvalid = vi.fn();
    validator('https://other.example.com', cbInvalid);
    expect(cbInvalid.mock.calls[0][0]).toBeInstanceOf(Error);
  });
});
