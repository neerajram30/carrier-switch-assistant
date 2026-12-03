import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  maskApiKey,
  validateGeminiInputs,
  validateGeminiModelConnection,
} from './gemini-validator';

describe('gemini-validator', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('masks API keys without exposing full secret', () => {
    expect(maskApiKey('AIzaSyA1234567890XYZ')).toBe('AIza••••0XYZ');
    expect(maskApiKey('short')).toBe('sh••••');
    expect(maskApiKey('')).toBe('');
  });

  it('rejects non-gemini models and invalid API keys before calling network', async () => {
    const fetchSpy = vi.spyOn(global, 'fetch');

    expect(validateGeminiInputs('gpt-4o', 'AIzaSyA1234567890XYZ')).toEqual({
      valid: false,
      error: 'Only Gemini models (starting with "gemini-") are currently supported.',
    });

    const missingKey = await validateGeminiModelConnection({
      modelId: 'gemini-2.5-flash',
      apiKey: '',
    });
    expect(missingKey.ok).toBe(false);
    expect(missingKey.error).toMatch(/API key is required/i);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('communicates with Gemini API and returns verified result on 200 OK', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [{ text: 'OK' }],
            },
          },
        ],
      }),
    } as Response);

    const result = await validateGeminiModelConnection({
      modelId: 'gemini-2.5-pro',
      apiKey: 'AIzaSyTestValidKey123456',
    });

    expect(result.ok).toBe(true);
    expect(result.modelId).toBe('gemini-2.5-pro');
    expect(result.replyPreview).toBe('OK');
    expect(result.latencyMs).toBeGreaterThan(0);
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(vi.mocked(global.fetch).mock.calls[0]?.[0]).toContain(
      'models/gemini-2.5-pro:generateContent',
    );
  });

  it('returns actionable sanitized error when Gemini API rejects credentials', async () => {
    const secret = 'AIzaSySecretKeyLeakCheck999';
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({
        error: {
          message: `API key not valid for ${secret}`,
        },
      }),
    } as Response);

    const result = await validateGeminiModelConnection({
      modelId: 'gemini-2.5-flash',
      apiKey: secret,
    });

    expect(result.ok).toBe(false);
    expect(result.statusCode).toBe(400);
    expect(result.error).toContain('[REDACTED]');
    expect(result.error).not.toContain(secret);
  });
});
