import { afterEach, describe, expect, it } from 'vitest';
import {
  decryptSecret,
  encryptSecret,
  maskApiKey,
  resolveEncryptionKey,
} from './encryption.util.js';

describe('encryption.util', () => {
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
  });

  it('encrypts and decrypts secrets round-trip with AES-256-GCM', () => {
    const key = resolveEncryptionKey('0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef');
    const secret = 'AIzaSySecretKeyForTesting123456';

    const encrypted = encryptSecret(secret, key);

    expect(encrypted.ciphertext).not.toBe(secret);
    expect(encrypted.iv).toBeTruthy();
    expect(encrypted.tag).toBeTruthy();

    const decrypted = decryptSecret(encrypted, key);
    expect(decrypted).toBe(secret);
  });

  it('fails decryption if auth tag is tampered with', () => {
    const key = resolveEncryptionKey('test-master-secret');
    const encrypted = encryptSecret('AIzaSyOriginalSecret987654', key);
    const tampered = {
      ...encrypted,
      ciphertext: Buffer.from('tampered-data').toString('base64'),
    };

    expect(() => decryptSecret(tampered, key)).toThrow();
  });

  it('requires SETTINGS_ENCRYPTION_KEY in production', () => {
    process.env.NODE_ENV = 'production';
    expect(() => resolveEncryptionKey(undefined)).toThrow(
      /SETTINGS_ENCRYPTION_KEY is required in production/i,
    );
  });

  it('masks API keys safely', () => {
    expect(maskApiKey('AIzaSyTest1234567890')).toBe('AIza••••7890');
    expect(maskApiKey('short')).toBe('sh••••');
  });
});
