import { getAuthHeaders } from '@/lib/auth-headers';
import type { UserTier } from '@/lib/admin';

export interface BackendSanitizedAiTierConfig {
  tier: UserTier;
  provider: 'gemini';
  modelId: string;
  apiKeyPreview: string | null;
  isConfigured: boolean;
  validatedAt: string | null;
  latencyMs: number | null;
  modelResponsePreview?: string | null;
}

export async function fetchAdminAiSettings(
  apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001',
): Promise<Record<UserTier, BackendSanitizedAiTierConfig>> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);
  let response: Response;
  try {
    response = await fetch(`${apiUrl}/api/v1/admin/ai-settings`, {
      method: 'GET',
      headers: getAuthHeaders(),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const msg = Array.isArray(err.message) ? err.message[0] : err.message;
    throw new Error(msg || `Failed to load AI settings (${response.status}).`);
  }

  return (await response.json()) as Record<UserTier, BackendSanitizedAiTierConfig>;
}

export async function saveAdminAiTierConfig(
  tier: UserTier,
  payload: { modelId: string; apiKey?: string },
  apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001',
): Promise<BackendSanitizedAiTierConfig> {
  const body: { provider: 'gemini'; modelId: string; apiKey?: string } = {
    provider: 'gemini',
    modelId: payload.modelId,
  };
  if (payload.apiKey && payload.apiKey.trim()) {
    body.apiKey = payload.apiKey.trim();
  }

  const response = await fetch(`${apiUrl}/api/v1/admin/ai-settings/${tier}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const msg = Array.isArray(err.message) ? err.message[0] : err.message;
    throw new Error(msg || `Failed to validate and save ${tier} configuration.`);
  }

  return (await response.json()) as BackendSanitizedAiTierConfig;
}
