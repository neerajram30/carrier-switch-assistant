import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';

export interface EncryptedSecretPayload {
  ciphertext: string;
  iv: string;
  tag: string;
}

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH_BYTES = 12;

export function resolveEncryptionKey(configuredMasterKey?: string): Buffer {
  const raw = configuredMasterKey?.trim();
  if (raw) {
    // Support 64-char hex, base64-encoded 32 bytes, or arbitrary passphrase derived via SHA-256
    if (/^[0-9a-f]{64}$/i.test(raw)) {
      return Buffer.from(raw, 'hex');
    }
    const base64Buf = Buffer.from(raw, 'base64');
    if (base64Buf.length === 32 && base64Buf.toString('base64') === raw) {
      return base64Buf;
    }
    return createHash('sha256').update(raw, 'utf8').digest();
  }

  const nodeEnv = process.env.NODE_ENV;
  if (nodeEnv === 'production') {
    throw new Error(
      'SETTINGS_ENCRYPTION_KEY is required in production to encrypt and decrypt AI provider keys.',
    );
  }

  const devFallback =
    process.env.AUTH_SECRET ||
    'career-switch-assistant-dev-encryption-key-fallback';
  return createHash('sha256').update(devFallback, 'utf8').digest();
}

export function encryptSecret(
  plaintext: string,
  masterKey: Buffer,
): EncryptedSecretPayload {
  const iv = randomBytes(IV_LENGTH_BYTES);
  const cipher = createCipheriv(ALGORITHM, masterKey, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();

  return {
    ciphertext: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
  };
}

export function decryptSecret(
  payload: EncryptedSecretPayload,
  masterKey: Buffer,
): string {
  const iv = Buffer.from(payload.iv, 'base64');
  const tag = Buffer.from(payload.tag, 'base64');
  const encrypted = Buffer.from(payload.ciphertext, 'base64');

  const decipher = createDecipheriv(ALGORITHM, masterKey, iv);
  decipher.setAuthTag(tag);

  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function maskApiKey(apiKey: string): string {
  const trimmed = apiKey.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 8) {
    return `${trimmed.slice(0, 2)}••••`;
  }
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}
