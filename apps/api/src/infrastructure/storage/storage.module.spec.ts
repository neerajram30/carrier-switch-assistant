import { ConfigService } from '@nestjs/config';
import { describe, expect, it } from 'vitest';
import { resolveStorageProvider } from './storage.module.js';

describe('resolveStorageProvider', () => {
  it('defaults to "s3" when NODE_ENV is production and STORAGE_PROVIDER is unset', () => {
    const config = new ConfigService({ NODE_ENV: 'production' });
    expect(resolveStorageProvider(config)).toBe('s3');
  });

  it('defaults to "vercel-blob" when NODE_ENV is development and STORAGE_PROVIDER is unset', () => {
    const config = new ConfigService({ NODE_ENV: 'development' });
    expect(resolveStorageProvider(config)).toBe('vercel-blob');
  });

  it('honors explicit STORAGE_PROVIDER=s3 even in development', () => {
    const config = new ConfigService({
      NODE_ENV: 'development',
      STORAGE_PROVIDER: 's3',
    });
    expect(resolveStorageProvider(config)).toBe('s3');
  });

  it('honors explicit STORAGE_PROVIDER=vercel-blob even in production', () => {
    const config = new ConfigService({
      NODE_ENV: 'production',
      STORAGE_PROVIDER: '  VERCEL-BLOB  ',
    });
    expect(resolveStorageProvider(config)).toBe('vercel-blob');
  });

  it('throws on unsupported STORAGE_PROVIDER values', () => {
    const config = new ConfigService({ STORAGE_PROVIDER: 'gcs' });
    expect(() => resolveStorageProvider(config)).toThrow(
      /Unsupported STORAGE_PROVIDER "gcs"/i,
    );
  });
});
