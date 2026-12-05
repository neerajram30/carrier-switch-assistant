import { getAuthHeaders } from './auth-headers';

export interface UserQuotaStatus {
  tier: 'free' | 'premium';
  role: 'user' | 'admin';
  resumeExtractionsUsed: number;
  resumeExtractionsLimit: number | null;
  resumeExtractionsRemaining: number | null;
  roadmapGenerationsUsed: number;
  roadmapGenerationsLimit: number | null;
  roadmapGenerationsRemaining: number | null;
}

export async function fetchAiQuota(
  apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001',
): Promise<UserQuotaStatus | null> {
  try {
    const response = await fetch(`${apiUrl}/api/v1/ai-settings/quota`, {
      method: 'GET',
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      return null;
    }
    return (await response.json()) as UserQuotaStatus;
  } catch {
    return null;
  }
}
