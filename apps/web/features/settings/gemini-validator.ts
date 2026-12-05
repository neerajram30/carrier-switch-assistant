export interface GeminiValidationInput {
  modelId: string;
  apiKey: string;
  signal?: AbortSignal;
}

export interface GeminiValidationResult {
  ok: boolean;
  modelId: string;
  latencyMs?: number;
  replyPreview?: string;
  validatedAt?: string;
  error?: string;
  statusCode?: number;
}

export function maskApiKey(apiKey: string): string {
  const trimmed = apiKey.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 8) {
    return `${trimmed.slice(0, 2)}••••`;
  }
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

export function validateGeminiInputs(
  modelId: string,
  apiKey: string,
): { valid: boolean; error?: string } {
  const trimmedModel = modelId.trim();
  const trimmedKey = apiKey.trim();

  if (!trimmedModel) {
    return { valid: false, error: 'Please select or enter a Gemini model ID.' };
  }
  if (/\s/.test(trimmedModel)) {
    return { valid: false, error: 'Model ID cannot contain whitespace.' };
  }
  if (!trimmedModel.toLowerCase().startsWith('gemini-')) {
    return {
      valid: false,
      error: 'Only Gemini models (starting with "gemini-") are currently supported.',
    };
  }
  if (!trimmedKey) {
    return {
      valid: false,
      error: 'Gemini API key is required to validate model communication.',
    };
  }
  if (/\s/.test(trimmedKey)) {
    return { valid: false, error: 'API key cannot contain spaces or line breaks.' };
  }
  if (trimmedKey.length < 12) {
    return {
      valid: false,
      error: 'API key appears too short. Enter a valid Google Gemini API key.',
    };
  }

  return { valid: true };
}

function sanitizeErrorText(rawText: string, apiKey: string): string {
  if (!rawText) return '';
  const trimmedKey = apiKey.trim();
  return trimmedKey ? rawText.split(trimmedKey).join('[REDACTED]') : rawText;
}

export async function validateGeminiModelConnection({
  modelId,
  apiKey,
  signal,
}: GeminiValidationInput): Promise<GeminiValidationResult> {
  const trimmedModel = modelId.trim();
  const trimmedKey = apiKey.trim();

  const inputCheck = validateGeminiInputs(trimmedModel, trimmedKey);
  if (!inputCheck.valid) {
    return {
      ok: false,
      modelId: trimmedModel,
      error: inputCheck.error,
    };
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    trimmedModel,
  )}:generateContent?key=${encodeURIComponent(trimmedKey)}`;

  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const timeoutController = new AbortController();
  const timeoutId = setTimeout(() => timeoutController.abort(), 15000);
  const onParentAbort = () => timeoutController.abort();
  signal?.addEventListener('abort', onParentAbort, { once: true });

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: 'Reply with OK' }],
          },
        ],
        generationConfig: {
          maxOutputTokens: 8,
          temperature: 0,
        },
      }),
      signal: timeoutController.signal,
    });

    const elapsed = Math.max(
      1,
      Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - start),
    );

    if (!response.ok) {
      let apiMessage = '';
      try {
        const errorJson = (await response.json()) as {
          error?: { message?: string; status?: string };
        };
        apiMessage = errorJson.error?.message || '';
      } catch {
        apiMessage = await response.text().catch(() => '');
      }

      const safeMessage = sanitizeErrorText(apiMessage, trimmedKey).slice(0, 220);

      if (response.status === 400 || response.status === 401 || response.status === 403) {
        return {
          ok: false,
          modelId: trimmedModel,
          statusCode: response.status,
          latencyMs: elapsed,
          error:
            safeMessage ||
            'Gemini rejected the API key or request parameters. Verify your key permissions.',
        };
      }
      if (response.status === 404) {
        return {
          ok: false,
          modelId: trimmedModel,
          statusCode: response.status,
          latencyMs: elapsed,
          error: `Model "${trimmedModel}" was not found on the Gemini API.`,
        };
      }
      if (response.status === 429) {
        return {
          ok: false,
          modelId: trimmedModel,
          statusCode: response.status,
          latencyMs: elapsed,
          error:
            safeMessage ||
            'Gemini API quota or rate limit exceeded for this API key.',
        };
      }

      return {
        ok: false,
        modelId: trimmedModel,
        statusCode: response.status,
        latencyMs: elapsed,
        error:
          safeMessage ||
          `Gemini model communication failed with HTTP ${response.status}.`,
      };
    }

    const payload = (await response.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const replyText = payload.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!replyText) {
      return {
        ok: false,
        modelId: trimmedModel,
        latencyMs: elapsed,
        error: 'Gemini returned an empty response payload. Check model compatibility.',
      };
    }

    return {
      ok: true,
      modelId: trimmedModel,
      latencyMs: elapsed,
      replyPreview: replyText.slice(0, 48),
      validatedAt: new Date().toISOString(),
    };
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      return {
        ok: false,
        modelId: trimmedModel,
        error: 'Validation timed out while waiting for Gemini to respond.',
      };
    }
    const rawMsg = err instanceof Error ? err.message : 'Network failure';
    return {
      ok: false,
      modelId: trimmedModel,
      error: `Unable to communicate with Gemini model (${sanitizeErrorText(rawMsg, trimmedKey)}).`,
    };
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onParentAbort);
  }
}
