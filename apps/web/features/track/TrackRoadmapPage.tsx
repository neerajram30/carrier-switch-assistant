'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { VStack } from '@astryxdesign/core/Stack';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Text } from '@astryxdesign/core/Text';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  ListTodo,
  Sparkles,
  Target,
  Terminal,
} from 'lucide-react';

import { InternalPageLayout } from '@/features/navigation/InternalPageLayout';
import { getAuthHeaders } from '@/lib/auth-headers';
import { readClientCache, writeClientCache } from '@/lib/client-cache';
import { TaskTutorials, WeeklyMiniProjects, type WeeklyProject } from './RoadmapLearning';
import { RoadmapGenerationProgress } from './RoadmapGenerationProgress';
import { isGeneratingRoadmap, useRoadmapGeneration } from './useRoadmapGeneration';
import { TrackRoadmapSkeleton } from './TrackRoadmapSkeleton';

export interface DailyTask {
  id: string;
  dayNumber: number;
  dayLabel: string;
  title: string;
  learningFocus: string;
  actionItem: string;
  duration: string;
  isCompleted: boolean;
  completedAt?: string | null;
}

export interface TrackMilestone {
  id: string;
  week: string;
  title: string;
  description: string;
  duration: string;
  completed: boolean;
  category: string;
  dailyTasks: DailyTask[];
  weeklyProjects?: WeeklyProject[];
}

export interface ActiveRoadmapSummary {
  id: string;
  targetRole: string;
  progressPercent: number;
  milestonesCount?: number;
}

interface ApiMilestone {
  id: string;
  weekRange?: string;
  week?: string;
  title: string;
  description: string;
  duration: string;
  isCompleted?: boolean;
  completed?: boolean;
  category?: string;
  dailyTasks?: DailyTask[];
  weeklyProjects?: WeeklyProject[];
}

interface CachedTrackPayload {
  roadmaps: ActiveRoadmapSummary[];
  activeRoadmapId: string | null;
  targetRole: string;
  milestones: TrackMilestone[];
}

export function TrackRoadmapPage() {
  const { data: session, status } = useSession();
  const { generation } = useRoadmapGeneration();
  const generatingRoadmap = isGeneratingRoadmap(generation);
  const completedGenerationId = generation?.status === 'COMPLETED' ? generation.id : null;
  const sessionUserId = session?.user?.id ?? undefined;
  const sessionApiToken = session?.user?.apiToken ?? undefined;
  const searchParams = useSearchParams();
  const paramRoadmapId = searchParams?.get('roadmapId') || null;
  const initialCacheKey = `track:${paramRoadmapId || 'default'}`;
  const initialCached = readClientCache<CachedTrackPayload>(initialCacheKey);

  const [activeRoadmapId, setActiveRoadmapId] = useState<string | null>(
    () => initialCached?.activeRoadmapId ?? paramRoadmapId,
  );
  const [roadmaps, setRoadmaps] = useState<ActiveRoadmapSummary[]>(
    () => initialCached?.roadmaps ?? [],
  );
  const [targetRole, setTargetRole] = useState<string>(
    () => initialCached?.targetRole ?? '',
  );
  const currentRole = useSyncExternalStore(
    (onStoreChange) => {
      window.addEventListener('storage', onStoreChange);
      return () => window.removeEventListener('storage', onStoreChange);
    },
    () => {
      try {
        const stored = sessionStorage.getItem('csa_career_profile');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && typeof parsed.currentRole === 'string') {
            return parsed.currentRole;
          }
        }
      } catch {
        // Ignore fallback
      }
      return 'Software Engineer';
    },
    () => 'Software Engineer',
  );
  const [milestones, setMilestones] = useState<TrackMilestone[]>(
    () => initialCached?.milestones ?? [],
  );
  const [loading, setLoading] = useState<boolean>(() => !initialCached);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [expandedMilestones, setExpandedMilestones] = useState<Record<string, boolean>>(() => {
    if (!initialCached?.milestones?.length) return {};
    const firstActive = initialCached.milestones.find((m) => !m.completed);
    const target = firstActive || initialCached.milestones[0];
    return target ? { [target.id]: true } : {};
  });
  const [syncTrigger, setSyncTrigger] = useState<number>(0);

  useEffect(() => {
    if (status === 'authenticated' && session?.user) {
      try {
        if (session.user.id) {
          localStorage.setItem('csa_user_id', session.user.id);
        }
        if (session.user.apiToken) {
          localStorage.setItem('csa_auth_token', session.user.apiToken);
        }
      } catch {
        // ignore storage errors
      }
    }
  }, [session, status]);

  useEffect(() => {
    if (status === 'loading') {
      return;
    }

    let isMounted = true;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    async function loadTrackData() {
      try {
        const apiUrl = (
          process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'
        ).replace(/\/+$/, '');
        const query = activeRoadmapId ? `?roadmapId=${encodeURIComponent(activeRoadmapId)}` : '';
        const res = await fetch(`${apiUrl}/api/v1/roadmap${query}`, {
          headers: getAuthHeaders(sessionUserId, sessionApiToken),
          signal: controller.signal,
        });

        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          const msg =
            errJson.message ||
            `Failed to load roadmap execution telemetry (${res.status} ${res.statusText})`;
          throw new Error(msg);
        }

        const data = await res.json();
        if (data) {
          const nextRoadmaps: ActiveRoadmapSummary[] = Array.isArray(data.roadmaps)
            ? data.roadmaps
            : [];
          const nextActiveId: string | null = data.id || activeRoadmapId || null;
          const nextTargetRole: string = data.targetRole || '';

          if (Array.isArray(data.roadmaps)) {
            setRoadmaps(nextRoadmaps);
          }
          if (data.id) {
            setActiveRoadmapId(data.id);
          }
          if (data.targetRole) {
            setTargetRole(data.targetRole);
          }
          if (Array.isArray(data.milestones)) {
            const mapped: TrackMilestone[] = data.milestones.map((m: ApiMilestone) => ({
              id: m.id,
              week: m.weekRange || m.week || 'Sprint',
              title: m.title,
              description: m.description,
              duration: m.duration,
              completed: Boolean(m.isCompleted ?? m.completed),
              category: m.category || 'Architecture',
              dailyTasks: Array.isArray(m.dailyTasks) ? m.dailyTasks : [],
              weeklyProjects: m.weeklyProjects,
            }));

            setMilestones(mapped);

            // Preserve user's expanded state if already populated from cache
            setExpandedMilestones((prev) => {
              if (Object.keys(prev).length > 0) return prev;
              const initialExpanded: Record<string, boolean> = {};
              const firstActive = mapped.find((m) => !m.completed);
              if (firstActive) {
                initialExpanded[firstActive.id] = true;
              } else if (mapped.length > 0) {
                initialExpanded[mapped[0].id] = true;
              }
              return initialExpanded;
            });

            const payload: CachedTrackPayload = {
              roadmaps: nextRoadmaps,
              activeRoadmapId: nextActiveId,
              targetRole: nextTargetRole,
              milestones: mapped,
            };
            writeClientCache(`track:${nextActiveId || 'default'}`, payload);
            if (!activeRoadmapId) {
              writeClientCache('track:default', payload);
            }
          } else {
            setMilestones([]);
          }
        }
      } catch (err: unknown) {
        if (!isMounted) return;
        const isAbort = err instanceof Error && err.name === 'AbortError';
        const errorMsg = isAbort
          ? 'Request timed out while loading roadmap execution plan. Please check your API connection and retry.'
          : err instanceof Error
            ? err.message
            : 'Failed to synchronize roadmap execution plan with server.';
        setFetchError(errorMsg);
        setMilestones([]);
      } finally {
        clearTimeout(timeoutId);
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    void loadTrackData();

    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [activeRoadmapId, completedGenerationId, syncTrigger, status, sessionUserId, sessionApiToken]);

  // Keep session cache synchronized after task/milestone completion toggles
  useEffect(() => {
    if (!loading && !fetchError && milestones.length > 0) {
      writeClientCache<CachedTrackPayload>(`track:${activeRoadmapId || 'default'}`, {
        roadmaps,
        activeRoadmapId,
        targetRole,
        milestones,
      });
    }
  }, [loading, fetchError, roadmaps, activeRoadmapId, targetRole, milestones]);

  const handleSwitchRoadmap = (newRoadmapId: string) => {
    if (newRoadmapId === activeRoadmapId) return;
    const cachedTarget = readClientCache<CachedTrackPayload>(`track:${newRoadmapId}`);
    if (cachedTarget) {
      setRoadmaps(cachedTarget.roadmaps);
      setTargetRole(cachedTarget.targetRole);
      setMilestones(cachedTarget.milestones);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setFetchError(null);
    setActiveRoadmapId(newRoadmapId);
    if (typeof window !== 'undefined') {
      window.history.pushState(
        null,
        '',
        `/track?roadmapId=${encodeURIComponent(newRoadmapId)}`,
      );
    }
  };

  const handleRetrySync = () => {
    setLoading(true);
    setFetchError(null);
    setSyncTrigger((prev) => prev + 1);
  };

  const toggleExpand = (id: string) => {
    setExpandedMilestones((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const expandAll = () => {
    const allExp: Record<string, boolean> = {};
    milestones.forEach((m) => {
      allExp[m.id] = true;
    });
    setExpandedMilestones(allExp);
  };

  const collapseAll = () => {
    setExpandedMilestones({});
  };

  // Toggle whole milestone
  const handleToggleMilestone = async (milestoneId: string) => {
    setMilestones((prev) =>
      prev.map((m) => {
        if (m.id === milestoneId) {
          const nextState = !m.completed;
          return {
            ...m,
            completed: nextState,
            dailyTasks: m.dailyTasks.map((t) => ({
              ...t,
              isCompleted: nextState,
            })),
          };
        }
        return m;
      }),
    );

    try {
      const apiUrl = (
        process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'
      ).replace(/\/+$/, '');
      const res = await fetch(`${apiUrl}/api/v1/roadmap/milestones/${milestoneId}/toggle`, {
        method: 'PATCH',
        headers: getAuthHeaders(sessionUserId, sessionApiToken),
      });

      if (res.ok) {
        const data = await res.json();
        if (typeof data.progressPercent === 'number' && activeRoadmapId) {
          setRoadmaps((prev) =>
            prev.map((r) =>
              r.id === activeRoadmapId
                ? { ...r, progressPercent: data.progressPercent }
                : r,
            ),
          );
        }
      }
    } catch {
      // Graceful degradation
    }
  };

  // Toggle individual daily task
  const handleToggleDailyTask = async (milestoneId: string, taskId: string) => {
    setMilestones((prev) =>
      prev.map((m) => {
        if (m.id === milestoneId) {
          const updatedTasks = m.dailyTasks.map((t) =>
            t.id === taskId ? { ...t, isCompleted: !t.isCompleted } : t,
          );
          const allCompleted =
            updatedTasks.length > 0 && updatedTasks.every((t) => t.isCompleted);
          return {
            ...m,
            completed: allCompleted,
            dailyTasks: updatedTasks,
          };
        }
        return m;
      }),
    );

    try {
      const apiUrl = (
        process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'
      ).replace(/\/+$/, '');
      const res = await fetch(
        `${apiUrl}/api/v1/roadmap/milestones/${milestoneId}/tasks/${taskId}/toggle`,
        {
          method: 'PATCH',
          headers: getAuthHeaders(sessionUserId, sessionApiToken),
        },
      );

      if (res.ok) {
        const data = await res.json();
        if (typeof data.progressPercent === 'number' && activeRoadmapId) {
          setRoadmaps((prev) =>
            prev.map((r) =>
              r.id === activeRoadmapId
                ? { ...r, progressPercent: data.progressPercent }
                : r,
            ),
          );
        }
      }
    } catch {
      // Graceful degradation
    }
  };

  // Metrics calculation
  let totalDailyTasks = 0;
  let completedDailyTasks = 0;

  milestones.forEach((m) => {
    totalDailyTasks += m.dailyTasks.length;
    completedDailyTasks += m.dailyTasks.filter((t) => t.isCompleted).length;
  });

  const progressPercent =
    totalDailyTasks > 0
      ? Math.round((completedDailyTasks / totalDailyTasks) * 100)
      : milestones.length > 0
        ? Math.round(
            (milestones.filter((m) => m.completed).length / milestones.length) * 100,
          )
        : 0;

  const completedMilestonesCount = milestones.filter((m) => m.completed).length;

  const filteredMilestones = milestones.filter((m) => {
    if (filter === 'active') return !m.completed;
    if (filter === 'completed') return m.completed;
    return true;
  });

  const hasSelectedPath = Boolean(targetRole && targetRole.trim().length > 0);

  return (
    <InternalPageLayout
      maxWidth="100%"
      badge="ROADMAP EXECUTION TRACKER // DAILY SPRINT LOG"
      badgeIcon={<Target size={12} />}
      badgeSecondaryText="Daily Learning & Micro-Task Engine"
      title="Track Roadmap Progress"
      description={`Systematic daily execution plan calibrated from your ${currentRole} baseline toward ${
        hasSelectedPath ? targetRole : 'your chosen target role'
      }.`}
      current="track"
    >
      {generation && (
        <RoadmapGenerationProgress
          generation={generation}
          activeRoadmapId={activeRoadmapId}
          onOpenRoadmap={handleSwitchRoadmap}
        />
      )}

      {/* LOADING SKELETON STATE */}
      {loading && !fetchError && <TrackRoadmapSkeleton />}

      {/* ERROR STATE: Transparent error card with real message (NO fallback!) */}
      {fetchError && !loading && (
        <Card
          variant="default"
          elevation="low"
          style={{
            background: 'rgba(21, 22, 33, 0.95)',
            border: '1.5px solid rgba(239, 68, 68, 0.45)',
            padding: '36px 32px',
            textAlign: 'center',
            borderRadius: 16,
            boxShadow:
              '0 20px 50px rgba(0, 0, 0, 0.8), 0 0 20px rgba(239, 68, 68, 0.2)',
          }}
        >
          <VStack gap={4} align="center">
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: '50%',
                background: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid rgba(239, 68, 68, 0.4)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#F87171',
              }}
            >
              <AlertTriangle size={26} />
            </div>
            <VStack gap={2} align="center">
              <Heading level={2} weight="semibold" style={{ color: '#ffffff' }}>
                Roadmap Synchronization Error
              </Heading>
              <Text
                type="supporting"
                color="secondary"
                style={{
                  maxWidth: 540,
                  lineHeight: 1.6,
                  color: '#FCA5A5',
                  wordBreak: 'break-word',
                }}
              >
                {fetchError}
              </Text>
            </VStack>
            <button
              type="button"
              onClick={handleRetrySync}
              style={{
                background:
                  'linear-gradient(353deg, rgb(91, 99, 211) 17.51%, rgb(124, 135, 247) 183.08%)',
                color: '#ffffff',
                border: 'none',
                borderRadius: 9999,
                padding: '10px 26px',
                fontSize: '0.88rem',
                fontWeight: 500,
                cursor: 'pointer',
                boxShadow: '0 0 16px rgba(91, 99, 211, 0.35)',
              }}
            >
              Retry Synchronization
            </button>
          </VStack>
        </Card>
      )}

      {/* EMPTY STATE */}
      {!loading && !fetchError && !generatingRoadmap && !hasSelectedPath && milestones.length === 0 && (
        <Card
          variant="default"
          elevation="low"
          style={{
            background: 'var(--color-carbon-surface, #151621)',
            border: '1px solid var(--color-gunmetal, #1f2433)',
            padding: '48px 32px',
            textAlign: 'center',
            borderRadius: 16,
          }}
        >
          <VStack gap={4} align="center">
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: '50%',
                background: 'rgba(91, 99, 211, 0.12)',
                border: '1px solid rgba(152, 164, 247, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--color-periwinkle-glow, #98a4f7)',
              }}
            >
              <Compass size={32} />
            </div>
            <VStack gap={2} align="center">
              <Heading level={2} weight="semibold">
                No Target Career Path Selected Yet
              </Heading>
              <Text
                type="supporting"
                color="secondary"
                style={{ maxWidth: 520, lineHeight: 1.6 }}
              >
                To generate your daily tasks, learning objectives, and weekly
                milestone sprints, explore our interactive trajectory constellation
                and lock in your target destination.
              </Text>
            </VStack>
            <Link href="/explore" style={{ textDecoration: 'none' }}>
              <button
                type="button"
                id="explore-paths-cta"
                style={{
                  background:
                    'linear-gradient(353deg, rgb(91, 99, 211) 17.51%, rgb(124, 135, 247) 183.08%)',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: 9999,
                  padding: '12px 28px',
                  fontSize: '0.96rem',
                  fontWeight: 500,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  boxShadow:
                    '0 0 20px rgba(91, 99, 211, 0.4), inset 0 1px 2px rgba(255, 255, 255, 0.25)',
                }}
              >
                <span>Explore &amp; Select Career Path</span>
                <ArrowRight size={16} />
              </button>
            </Link>
          </VStack>
        </Card>
      )}

      {/* MAIN ROADMAP TRACK CONTENT */}
      {!loading && !fetchError && (hasSelectedPath || milestones.length > 0) && (
        <VStack gap={6} width="100%">
          {/* Executive Overview & Macro Progress Deck */}
          <div
            style={{
              background: 'var(--color-carbon-surface, #151621)',
              border: '1px solid var(--color-gunmetal, #1f2433)',
              borderRadius: 16,
              padding: 'clamp(14px, 3vw, 28px)',
              boxShadow:
                'var(--shadow-subtle, rgba(255, 255, 255, 0.25) 0px 1px 3px 0px inset)',
              display: 'flex',
              flexDirection: 'column',
              gap: 20,
            }}
          >
            {/* MULTI-ROADMAP SWITCHER BAR */}
            {roadmaps.length > 0 && (
              <div
                className="flex flex-col gap-2.5 pb-4 border-b border-[#1f2433] w-full min-w-0"
              >
                {/* Active Roadmaps Title at Top */}
                <div className="flex items-center justify-between gap-2">
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      color: 'var(--color-muted-steel, #646e87)',
                      letterSpacing: '0.06em',
                      textTransform: 'uppercase',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    Active Roadmaps ({roadmaps.length}):
                  </span>
                </div>

                {/* Tabs Underneath: Scrollable Single Line on Mobile, Wrapping on Desktop */}
                <div
                  className="flex items-center gap-2 w-full min-w-0 flex-nowrap overflow-x-auto sm:flex-wrap [&::-webkit-scrollbar]:hidden"
                  style={{
                    WebkitOverflowScrolling: 'touch',
                    scrollbarWidth: 'none',
                    msOverflowStyle: 'none',
                    paddingBottom: 2,
                  }}
                >
                  {roadmaps.map((rm) => {
                    const isCurrent =
                      rm.id === activeRoadmapId ||
                      rm.targetRole.toLowerCase() === targetRole.toLowerCase();

                    return (
                      <button
                        key={rm.id}
                        type="button"
                        onClick={() => handleSwitchRoadmap(rm.id)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '6px 14px',
                          borderRadius: 9999,
                          background: isCurrent
                            ? 'linear-gradient(135deg, rgba(91, 99, 211, 0.4) 0%, rgba(21, 22, 33, 0.95) 100%)'
                            : 'rgba(21, 22, 33, 0.7)',
                          border: isCurrent
                            ? '1.5px solid var(--color-periwinkle-glow, #98a4f7)'
                            : '1px solid var(--color-gunmetal, #1f2433)',
                          boxShadow: isCurrent
                            ? '0 0 14px rgba(152, 164, 247, 0.35), inset 0 1px 2px rgba(255, 255, 255, 0.2)'
                            : 'none',
                          color: isCurrent
                            ? '#ffffff'
                            : 'var(--color-frost, #c9d3ee)',
                          fontSize: '0.78rem',
                          fontWeight: isCurrent ? 600 : 500,
                          cursor: 'pointer',
                          transition: 'all 0.18s ease',
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                        }}
                      >
                        <span
                          style={{
                            color: isCurrent ? '#98a4f7' : '#646e87',
                          }}
                        >
                          🎯
                        </span>
                        <span>{rm.targetRole}</span>
                        <span
                          style={{
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            padding: '2px 6px',
                            borderRadius: 9999,
                            background: isCurrent
                              ? 'rgba(134, 239, 172, 0.22)'
                              : 'rgba(255, 255, 255, 0.06)',
                            color: isCurrent
                              ? '#86EFAC'
                              : 'var(--color-muted-steel, #646e87)',
                          }}
                        >
                          {rm.progressPercent}%
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Trajectory Header & Action Buttons */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 16,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    background: 'rgba(91, 99, 211, 0.15)',
                    border: '1px solid rgba(152, 164, 247, 0.3)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--color-periwinkle-glow, #98a4f7)',
                  }}
                >
                  <ListTodo size={22} />
                </div>
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      marginBottom: 2,
                    }}
                  >
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        color: 'var(--color-periwinkle-glow, #98a4f7)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                      }}
                    >
                      Target Trajectory
                    </span>
                    <StatusDot variant="success" label="Active" />
                  </div>
                  <Heading
                    level={2}
                    weight="semibold"
                    style={{ fontSize: '1.4rem', margin: 0 }}
                  >
                    {targetRole || 'Software Engineer Trajectory'}
                  </Heading>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Button
                  label="Expand All"
                  variant="ghost"
                  size="sm"
                  onClick={expandAll}
                />
                <Button
                  label="Collapse All"
                  variant="ghost"
                  size="sm"
                  onClick={collapseAll}
                />
              </div>
            </div>

            {/* Macro Progress Bar */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Sparkles
                    size={14}
                    style={{ color: 'var(--color-periwinkle-glow, #98a4f7)' }}
                  />
                  <span
                    style={{
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      color: '#ffffff',
                    }}
                  >
                    Roadmap Execution Progress
                  </span>
                </div>
                <span
                  style={{
                    fontSize: '1rem',
                    fontWeight: 700,
                    color:
                      progressPercent === 100
                        ? '#86EFAC'
                        : 'var(--color-periwinkle-glow, #98a4f7)',
                  }}
                >
                  {progressPercent}% Complete
                </span>
              </div>
              <div
                style={{
                  width: '100%',
                  height: 10,
                  borderRadius: 9999,
                  background: 'var(--color-void-black, #0f101a)',
                  border: '1px solid var(--color-gunmetal, #1f2433)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    height: '100%',
                    width: `${progressPercent}%`,
                    background:
                      progressPercent === 100
                        ? '#10b981'
                        : 'linear-gradient(90deg, #5b63d3, #7c87f7, #38bdf8)',
                    borderRadius: 9999,
                    transition: 'width 0.4s ease',
                  }}
                />
              </div>
            </div>

            {/* Summary Stat Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                gap: 12,
                paddingTop: 12,
                borderTop: '1px solid var(--color-gunmetal, #1f2433)',
              }}
            >
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 8,
                  background: 'var(--color-void-black, #0f101a)',
                  border: '1px solid var(--color-gunmetal, #1f2433)',
                }}
              >
                <span
                  style={{
                    fontSize: '0.74rem',
                    color: 'var(--color-muted-steel, #646e87)',
                  }}
                >
                  Daily Tasks Finished
                </span>
                <div
                  style={{
                    fontSize: '1.15rem',
                    fontWeight: 700,
                    color: '#ffffff',
                    marginTop: 2,
                  }}
                >
                  {completedDailyTasks}{' '}
                  <span
                    style={{
                      fontSize: '0.82rem',
                      fontWeight: 400,
                      color: 'var(--color-frost, #c9d3ee)',
                    }}
                  >
                    / {totalDailyTasks} Days
                  </span>
                </div>
              </div>

              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 8,
                  background: 'var(--color-void-black, #0f101a)',
                  border: '1px solid var(--color-gunmetal, #1f2433)',
                }}
              >
                <span
                  style={{
                    fontSize: '0.74rem',
                    color: 'var(--color-muted-steel, #646e87)',
                  }}
                >
                  Sprints Completed
                </span>
                <div
                  style={{
                    fontSize: '1.15rem',
                    fontWeight: 700,
                    color: '#ffffff',
                    marginTop: 2,
                  }}
                >
                  {completedMilestonesCount}{' '}
                  <span
                    style={{
                      fontSize: '0.82rem',
                      fontWeight: 400,
                      color: 'var(--color-frost, #c9d3ee)',
                    }}
                  >
                    / {milestones.length} Sprints
                  </span>
                </div>
              </div>

              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 8,
                  background: 'var(--color-void-black, #0f101a)',
                  border: '1px solid var(--color-gunmetal, #1f2433)',
                }}
              >
                <span
                  style={{
                    fontSize: '0.74rem',
                    color: 'var(--color-muted-steel, #646e87)',
                  }}
                >
                  Estimated Timeline
                </span>
                <div
                  style={{
                    fontSize: '1.15rem',
                    fontWeight: 700,
                    color: 'var(--color-periwinkle-glow, #98a4f7)',
                    marginTop: 2,
                  }}
                >
                  4 - 6 Months
                </div>
              </div>

              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 8,
                  background: 'var(--color-void-black, #0f101a)',
                  border: '1px solid var(--color-gunmetal, #1f2433)',
                }}
              >
                <span
                  style={{
                    fontSize: '0.74rem',
                    color: 'var(--color-muted-steel, #646e87)',
                  }}
                >
                  Study Pace
                </span>
                <div
                  style={{
                    fontSize: '1.15rem',
                    fontWeight: 700,
                    color: '#86EFAC',
                    marginTop: 2,
                  }}
                >
                  ~8 hrs / week
                </div>
              </div>
            </div>
          </div>

          {/* Sprints Filter & Navigation Bar */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={() => setFilter('all')}
                style={{
                  background:
                    filter === 'all'
                      ? 'rgba(91, 99, 211, 0.2)'
                      : 'var(--color-void-black, #0f101a)',
                  color:
                    filter === 'all'
                      ? 'var(--color-periwinkle-glow, #98a4f7)'
                      : 'var(--color-muted-steel, #646e87)',
                  border:
                    filter === 'all'
                      ? '1px solid var(--color-periwinkle-glow, #98a4f7)'
                      : '1px solid var(--color-gunmetal, #1f2433)',
                  borderRadius: 9999,
                  padding: '6px 16px',
                  fontSize: '0.82rem',
                  fontWeight: 500,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                All Sprints ({milestones.length})
              </button>

              <button
                type="button"
                onClick={() => setFilter('active')}
                style={{
                  background:
                    filter === 'active'
                      ? 'rgba(91, 99, 211, 0.2)'
                      : 'var(--color-void-black, #0f101a)',
                  color:
                    filter === 'active'
                      ? 'var(--color-periwinkle-glow, #98a4f7)'
                      : 'var(--color-muted-steel, #646e87)',
                  border:
                    filter === 'active'
                      ? '1px solid var(--color-periwinkle-glow, #98a4f7)'
                      : '1px solid var(--color-gunmetal, #1f2433)',
                  borderRadius: 9999,
                  padding: '6px 16px',
                  fontSize: '0.82rem',
                  fontWeight: 500,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                In Progress ({milestones.length - completedMilestonesCount})
              </button>

              <button
                type="button"
                onClick={() => setFilter('completed')}
                style={{
                  background:
                    filter === 'completed'
                      ? 'rgba(16, 185, 129, 0.15)'
                      : 'var(--color-void-black, #0f101a)',
                  color:
                    filter === 'completed'
                      ? '#86EFAC'
                      : 'var(--color-muted-steel, #646e87)',
                  border:
                    filter === 'completed'
                      ? '1px solid #10b981'
                      : '1px solid var(--color-gunmetal, #1f2433)',
                  borderRadius: 9999,
                  padding: '6px 16px',
                  fontSize: '0.82rem',
                  fontWeight: 500,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                Completed ({completedMilestonesCount})
              </button>
            </div>

            <span
              style={{
                fontSize: '0.78rem',
                color: 'var(--color-muted-steel, #646e87)',
              }}
            >
              Click individual daily checkboxes to log micro-task completions.
            </span>
          </div>

          {/* SPRINT ACCORDION LIST */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {filteredMilestones.map((milestone) => {
              const isExpanded = Boolean(expandedMilestones[milestone.id]);
              const mTasks = milestone.dailyTasks || [];
              const firstWeek = milestone.week.match(/\bweek\s+(\d+)/i)?.[1];
              const startWeek = firstWeek
                ? Number(firstWeek)
                : milestones.indexOf(milestone) * 2 + 1;
              const mCompletedTasks = mTasks.filter((t) => t.isCompleted).length;
              const mProgress =
                mTasks.length > 0
                  ? Math.round((mCompletedTasks / mTasks.length) * 100)
                  : milestone.completed
                    ? 100
                    : 0;

              return (
                <div
                  key={milestone.id}
                  style={{
                    background: 'var(--color-carbon-surface, #151621)',
                    border: milestone.completed
                      ? '1px solid rgba(16, 185, 129, 0.35)'
                      : isExpanded
                        ? '1px solid rgba(152, 164, 247, 0.4)'
                        : '1px solid var(--color-gunmetal, #1f2433)',
                    borderRadius: 14,
                    overflow: 'hidden',
                    boxShadow: isExpanded
                      ? '0 8px 24px rgba(0, 0, 0, 0.45)'
                      : 'none',
                    transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
                  }}
                >
                  {/* Sprint Card Header */}
                  <div
                    style={{
                      padding: '18px 22px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 14,
                      background: milestone.completed
                        ? 'rgba(16, 185, 129, 0.04)'
                        : isExpanded
                          ? 'rgba(91, 99, 211, 0.05)'
                          : 'transparent',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 14,
                        flex: 1,
                        minWidth: 280,
                      }}
                    >
                      {/* Checkbox for entire sprint */}
                      <input
                        type="checkbox"
                        checked={milestone.completed}
                        onChange={() => handleToggleMilestone(milestone.id)}
                        aria-label={`Mark sprint ${milestone.title} as completed`}
                        style={{
                          width: 20,
                          height: 20,
                          accentColor: '#10b981',
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}
                      />

                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 4,
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                          }}
                        >
                          <span
                            style={{
                              fontSize: '0.72rem',
                              fontWeight: 600,
                              color: milestone.completed
                                ? '#86EFAC'
                                : 'var(--color-periwinkle-glow, #98a4f7)',
                              background: milestone.completed
                                ? 'rgba(16, 185, 129, 0.12)'
                                : 'rgba(91, 99, 211, 0.15)',
                              padding: '2px 8px',
                              borderRadius: 4,
                              letterSpacing: '0.04em',
                              textTransform: 'uppercase',
                            }}
                          >
                            {`${milestone.week} // ${milestone.category}`}
                          </span>

                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              fontSize: '0.74rem',
                              color: 'var(--color-muted-steel, #646e87)',
                            }}
                          >
                            <Clock size={12} />
                            {milestone.duration}
                          </span>
                        </div>

                        <Heading
                          level={3}
                          weight="medium"
                          style={{
                            fontSize: '1.08rem',
                            margin: 0,
                            color: milestone.completed
                              ? 'var(--color-frost, #c9d3ee)'
                              : '#ffffff',
                            textDecoration: milestone.completed
                              ? 'line-through'
                              : 'none',
                          }}
                        >
                          {milestone.title}
                        </Heading>
                      </div>
                    </div>

                    {/* Progress pill & Expand Button */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 16,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                        }}
                      >
                        <div
                          style={{
                            width: 100,
                            height: 6,
                            borderRadius: 9999,
                            background: 'var(--color-void-black, #0f101a)',
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              width: `${mProgress}%`,
                              height: '100%',
                              background:
                                mProgress === 100 ? '#10b981' : '#7c87f7',
                              borderRadius: 9999,
                            }}
                          />
                        </div>
                        <span
                          style={{
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            color:
                              mProgress === 100
                                ? '#86EFAC'
                                : 'var(--color-frost, #c9d3ee)',
                          }}
                        >
                          {mCompletedTasks} / {mTasks.length} Days ({mProgress}%)
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleExpand(milestone.id)}
                        aria-label={
                          isExpanded
                            ? 'Collapse daily tasks'
                            : 'Expand daily tasks'
                        }
                        style={{
                          background: 'rgba(255, 255, 255, 0.05)',
                          border: '1px solid var(--color-gunmetal, #1f2433)',
                          borderRadius: 8,
                          padding: '6px 12px',
                          color: 'var(--color-frost, #c9d3ee)',
                          fontSize: '0.8rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        <span>{isExpanded ? 'Hide Days' : 'View Days'}</span>
                        {isExpanded ? (
                          <ChevronUp size={15} />
                        ) : (
                          <ChevronDown size={15} />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Expanded Daily Tasks & Learning Section */}
                  {isExpanded && (
                    <div
                      style={{
                        padding: '16px 22px 24px',
                        borderTop: '1px solid var(--color-gunmetal, #1f2433)',
                        background: 'var(--color-void-black, #0f101a)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 16,
                      }}
                    >
                      {/* Sprint Overview */}
                      <Text
                        type="supporting"
                        color="secondary"
                        style={{
                          fontSize: '0.88rem',
                          lineHeight: 1.5,
                          maxWidth: 820,
                        }}
                      >
                        {milestone.description}
                      </Text>

                      <WeeklyMiniProjects
                        startWeek={startWeek}
                        projects={milestone.weeklyProjects}
                        tasks={mTasks}
                      />

                      {/* Daily Task List Header */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          paddingBottom: 4,
                          borderBottom:
                            '1px solid rgba(255, 255, 255, 0.06)',
                        }}
                      >
                        <Calendar
                          size={14}
                          style={{
                            color: 'var(--color-periwinkle-glow, #98a4f7)',
                          }}
                        />
                        <span
                          style={{
                            fontSize: '0.8rem',
                            fontWeight: 600,
                            color: 'var(--color-frost, #c9d3ee)',
                            textTransform: 'uppercase',
                            letterSpacing: '0.04em',
                          }}
                        >
                          Daily Micro-Tasks &amp; Action Plan
                        </span>
                      </div>

                      {/* Daily Task Items */}
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 12,
                        }}
                      >
                        {mTasks.map((task) => (
                          <div
                            key={task.id}
                            style={{
                              padding: '14px 16px',
                              borderRadius: 10,
                              background: task.isCompleted
                                ? 'rgba(16, 185, 129, 0.05)'
                                : 'var(--color-carbon-surface, #151621)',
                              border: task.isCompleted
                                ? '1px solid rgba(16, 185, 129, 0.3)'
                                : '1px solid var(--color-gunmetal, #1f2433)',
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: 14,
                              transition:
                                'background 0.15s ease, border-color 0.15s ease',
                            }}
                          >
                            {/* Checkbox for the day */}
                            <input
                              type="checkbox"
                              checked={task.isCompleted}
                              onChange={() =>
                                handleToggleDailyTask(milestone.id, task.id)
                              }
                              aria-label={`Toggle ${task.dayLabel}: ${task.title}`}
                              style={{
                                marginTop: 3,
                                width: 18,
                                height: 18,
                                accentColor: '#10b981',
                                cursor: 'pointer',
                                flexShrink: 0,
                              }}
                            />

                            <div
                              style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 8,
                                flex: 1,
                              }}
                            >
                              {/* Day Header row */}
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  flexWrap: 'wrap',
                                  gap: 8,
                                }}
                              >
                                <div
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 8,
                                  }}
                                >
                                  <span
                                    style={{
                                      fontSize: '0.74rem',
                                      fontWeight: 700,
                                      padding: '2px 8px',
                                      borderRadius: 4,
                                      background: task.isCompleted
                                        ? 'rgba(16, 185, 129, 0.15)'
                                        : 'rgba(91, 99, 211, 0.18)',
                                      color: task.isCompleted
                                        ? '#86EFAC'
                                        : 'var(--color-periwinkle-glow, #98a4f7)',
                                    }}
                                  >
                                    {task.dayLabel}
                                  </span>

                                  <span
                                    style={{
                                      fontSize: '0.94rem',
                                      fontWeight: 600,
                                      color: task.isCompleted
                                        ? 'var(--color-muted-steel, #646e87)'
                                        : '#ffffff',
                                      textDecoration: task.isCompleted
                                        ? 'line-through'
                                        : 'none',
                                    }}
                                  >
                                    {task.title}
                                  </span>
                                </div>

                                <div
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 8,
                                  }}
                                >
                                  <span
                                    style={{
                                      fontSize: '0.72rem',
                                      color:
                                        'var(--color-muted-steel, #646e87)',
                                    }}
                                  >
                                    Est. {task.duration || '2.5 hrs'}
                                  </span>

                                  {task.isCompleted && (
                                    <span
                                      style={{
                                        fontSize: '0.72rem',
                                        fontWeight: 600,
                                        color: '#86EFAC',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 3,
                                      }}
                                    >
                                      <CheckCircle2 size={12} />
                                      Done
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Structured Learning & Action Grid */}
                              <div
                                style={{
                                  display: 'grid',
                                  gridTemplateColumns:
                                    'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
                                  gap: 10,
                                  marginTop: 2,
                                }}
                              >
                                {/* Learning Objective */}
                                <div
                                  style={{
                                    padding: '8px 12px',
                                    borderRadius: 6,
                                    background: 'rgba(255, 255, 255, 0.02)',
                                    border:
                                      '1px solid rgba(255, 255, 255, 0.05)',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 3,
                                  }}
                                >
                                  <div
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: 5,
                                    }}
                                  >
                                    <BookOpen
                                      size={13}
                                      style={{
                                        color:
                                          'var(--color-periwinkle-glow, #98a4f7)',
                                      }}
                                    />
                                    <span
                                      style={{
                                        fontSize: '0.72rem',
                                        fontWeight: 600,
                                        color:
                                          'var(--color-periwinkle-glow, #98a4f7)',
                                      }}
                                    >
                                      Concepts &amp; Theory
                                    </span>
                                  </div>
                                  <span
                                    style={{
                                      fontSize: '0.8rem',
                                      color:
                                        'var(--color-frost, #c9d3ee)',
                                      lineHeight: 1.4,
                                    }}
                                  >
                                    {task.learningFocus}
                                  </span>
                                </div>

                                {/* Hands-on Lab Action */}
                                <div
                                  style={{
                                    padding: '8px 12px',
                                    borderRadius: 6,
                                    background: 'rgba(255, 255, 255, 0.02)',
                                    border:
                                      '1px solid rgba(255, 255, 255, 0.05)',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 3,
                                  }}
                                >
                                  <div
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: 5,
                                    }}
                                  >
                                    <Terminal
                                      size={13}
                                      style={{ color: '#38bdf8' }}
                                    />
                                    <span
                                      style={{
                                        fontSize: '0.72rem',
                                        fontWeight: 600,
                                        color: '#38bdf8',
                                      }}
                                    >
                                      Hands-on Lab Exercise
                                    </span>
                                  </div>
                                  <span
                                    style={{
                                      fontSize: '0.8rem',
                                      color:
                                        'var(--color-frost, #c9d3ee)',
                                      lineHeight: 1.4,
                                    }}
                                  >
                                    {task.actionItem}
                                  </span>
                                </div>
                              </div>
                              <TaskTutorials
                                title={task.title}
                                learningFocus={task.learningFocus}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </VStack>
      )}
    </InternalPageLayout>
  );
}

export default TrackRoadmapPage;
