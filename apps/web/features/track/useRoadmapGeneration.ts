'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { getAuthHeaders } from '@/lib/auth-headers';

export interface RoadmapGeneration {
  id: string;
  pathId: string;
  targetRole: string;
  status: 'GENERATING' | 'SAVING' | 'COMPLETED' | 'FAILED';
  roadmapId: string | null;
}

export function isGeneratingRoadmap(generation: RoadmapGeneration | null) {
  return generation?.status === 'GENERATING' || generation?.status === 'SAVING';
}

export function useRoadmapGeneration() {
  const { data: session, status } = useSession();
  const userId = session?.user?.id;
  const token = session?.user?.apiToken;
  const [snapshot, setSnapshot] = useState<{
    userId: string;
    generation: RoadmapGeneration | null;
  } | null>(null);
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    if (status !== 'authenticated' || !userId) return;
    const currentUserId = userId;

    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const apiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/+$/, '');

    async function check() {
      try {
        const response = await fetch(`${apiUrl}/api/v1/roadmap/generation`, {
          headers: getAuthHeaders(currentUserId, token),
          cache: 'no-store',
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]),
        });
        if (response.ok) {
          const { generation } = (await response.json()) as { generation: RoadmapGeneration | null };
          if (!controller.signal.aborted && generation !== undefined) {
            setSnapshot({ userId: currentUserId, generation });
          }
        }
      } catch {
        // Keep the last known status during a brief connection failure.
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(check, 2500);
      }
    }

    void check();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [revision, status, token, userId]);

  const generation = status === 'authenticated' && snapshot?.userId === userId
    ? snapshot?.generation ?? null
    : null;
  return { generation, refresh };
}
