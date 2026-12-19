'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { resumeHref, type CoachContext } from '@/features/coach/coach-context';
import { useSession } from 'next-auth/react';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { AlertTriangle, ArrowRight, ChevronDown, Compass, Target } from 'lucide-react';

import { InternalPageLayout } from '@/features/navigation/InternalPageLayout';
import { getAuthHeaders } from '@/lib/auth-headers';
import { MissionCard, type MissionStep } from './MissionCard';
import styles from './missions.module.css';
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
  steps: MissionStep[];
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
}

export interface ActiveRoadmapSummary {
  id: string;
  targetRole: string;
  progressPercent: number;
  milestonesCount?: number;
}

type ApiDailyTask = Omit<DailyTask, 'steps'> & { steps?: MissionStep[] | null };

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
  dailyTasks?: ApiDailyTask[];
}

function normalizeDailyTasks(tasks?: ApiDailyTask[]): DailyTask[] {
  return Array.isArray(tasks)
    ? tasks.map((task) => ({ ...task, steps: Array.isArray(task.steps) ? task.steps : [] }))
    : [];
}

function hasPractice(task: DailyTask) {
  return task.steps.some((step) => step.complete || step.firstAttemptAt);
}

function currentMission(milestone: TrackMilestone) {
  const unfinished = milestone.dailyTasks.filter((task) => !task.isCompleted);
  return unfinished.find(hasPractice) ?? unfinished[0];
}

const apiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/+$/, '');

export function TrackRoadmapPage() {
  const { data: session, status } = useSession();
  const params = useSearchParams();
  const paramRoadmapId = params?.get('roadmapId') ?? null;
  const milestoneId = params?.get('milestoneId');
  const taskId = params?.get('taskId');
  const stepId = params?.get('stepId');
  return (
    <TrackContent
      key={JSON.stringify([session?.user?.id, paramRoadmapId, milestoneId, taskId, stepId])}
      session={session}
      status={status}
      initialId={paramRoadmapId}
      milestoneId={milestoneId}
      taskId={taskId}
      stepId={stepId}
    />
  );
}

function TrackContent({
  session,
  status,
  initialId,
  milestoneId,
  taskId,
  stepId,
}: {
  session: ReturnType<typeof useSession>['data'];
  status: string;
  initialId: string | null;
  milestoneId?: string | null;
  taskId?: string | null;
  stepId?: string | null;
}) {
  const sessionUserId = session?.user?.id;
  const sessionApiToken = session?.user?.apiToken;
  const [requestedId, setRequestedId] = useState(initialId);
  const [activeRoadmapId, setActiveRoadmapId] = useState(initialId);
  const [roadmaps, setRoadmaps] = useState<ActiveRoadmapSummary[]>([]);
  const [targetRole, setTargetRole] = useState('');
  const [milestones, setMilestones] = useState<TrackMilestone[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [filter, setFilter] = useState('all');
  const [expandedMilestones, setExpandedMilestones] = useState<Record<string, boolean>>({});
  const [expandedTask, setExpandedTask] = useState<Record<string, string | null>>({});
  const [featured, setFeatured] = useState<{ sprint: string; task: string } | null>(null);
  const [syncTrigger, setSyncTrigger] = useState(0);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const [saveError, setSaveError] = useState<{
    milestoneId: string;
    taskId?: string;
    message: string;
  } | null>(null);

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
        const query = requestedId ? `?roadmapId=${encodeURIComponent(requestedId)}` : '';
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
        if (!isMounted) return;
        if (data) {
          const nextRoadmaps: ActiveRoadmapSummary[] = Array.isArray(data.roadmaps)
            ? data.roadmaps
            : [];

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
              dailyTasks: normalizeDailyTasks(m.dailyTasks),
            }));

            setMilestones(mapped);

            const requestedSprint = requestedId === initialId
              ? mapped.find((m) => m.id === milestoneId && m.dailyTasks.some((task) => task.id === taskId))
              : undefined;
            const first = requestedSprint ??
              mapped.find((m) => !m.completed && m.dailyTasks.some((task) => !task.isCompleted && hasPractice(task))) ??
              mapped.find((m) => !m.completed) ??
              mapped[0];
            setExpandedMilestones(first ? { [first.id]: true } : {});
            const mission = requestedSprint?.dailyTasks.find((task) => task.id === taskId) ?? (first && currentMission(first));
            setFeatured(mission ? { sprint: first.id, task: mission.id } : null);
            setExpandedTask(mission ? { [first.id]: mission.id } : {});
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
  }, [requestedId, syncTrigger, status, sessionUserId, sessionApiToken, initialId, milestoneId, taskId]);

  const handleSwitchRoadmap = (id: string) => {
    if (saving.current || id === activeRoadmapId) return;
    setLoading(true);
    setFetchError(null);
    setSaveError(null);
    setFilter('all');
    setRequestedId(id);
    window.history.pushState(null, '', `/track?roadmapId=${encodeURIComponent(id)}`);
    window.dispatchEvent(new CustomEvent('csa:coach-context'));
  };

  const handleRetrySync = () => {
    setLoading(true);
    setFetchError(null);
    setSyncTrigger((prev) => prev + 1);
  };

  async function updateProgress(
    milestone: TrackMilestone,
    task?: DailyTask,
    stepId?: string,
    complete?: boolean,
    values?: string[],
  ) {
    if (saving.current) return false;
    saving.current = true;
    setBusy(true);
    setSaveError(null);
    const path = [
      milestone.id,
      ...(task ? ['tasks', task.id] : []),
      ...(stepId ? ['steps', stepId] : ['toggle']),
    ];
    try {
      const response = await fetch(
        `${apiUrl}/api/v1/roadmap/milestones/${path.map(encodeURIComponent).join('/')}`,
        {
          method: 'PATCH',
          headers: getAuthHeaders(sessionUserId, sessionApiToken),
          body: stepId ? JSON.stringify({ complete, values }) : undefined,
        },
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          typeof data.message === 'string'
            ? data.message
            : 'Could not save progress. Please try again.',
        );
      setMilestones((prev) =>
        prev.map((m) =>
          m.id === milestone.id
            ? {
                ...m,
                completed: data.milestone.isCompleted,
                dailyTasks: normalizeDailyTasks(data.milestone.dailyTasks),
              }
            : m,
        ),
      );
      setRoadmaps((prev) =>
        prev.map((r) =>
          r.id === activeRoadmapId ? { ...r, progressPercent: data.progressPercent } : r,
        ),
      );
      window.dispatchEvent(new Event('csa:practice-saved'));
      if (stepId) window.dispatchEvent(new CustomEvent('csa:coach-context'));
      return true;
    } catch (error) {
      setSaveError({
        milestoneId: milestone.id,
        taskId: task?.id,
        message:
          error instanceof Error ? error.message : 'Could not save progress. Please try again.',
      });
      return false;
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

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
        ? Math.round((milestones.filter((m) => m.completed).length / milestones.length) * 100)
        : 0;

  const completedMilestonesCount = milestones.filter((m) => m.completed).length;

  const filteredMilestones = milestones.filter((m) => {
    if (filter === 'active') return !m.completed;
    if (filter === 'completed') return m.completed;
    return true;
  });

  const hasSelectedPath = Boolean(targetRole && targetRole.trim().length > 0);
  const featuredSprint = filter === 'all' && milestones.find((m) => m.id === featured?.sprint);
  const featuredTask =
    featuredSprint && featuredSprint.dailyTasks.find((task) => task.id === featured?.task);

  function missionCard(m: TrackMilestone, task: DailyTask, context?: string) {
    const expanded = expandedTask[m.id] === task.id;
    const nextSprint = milestones.find((sprint) => currentMission(sprint));
    const next = nextSprint && currentMission(nextSprint);
    return (
      <MissionCard
        key={m.id + '/' + task.id}
        task={task}
        context={context}
        initialStepId={requestedId === initialId && milestoneId === m.id && taskId === task.id ? stepId : undefined}
        onAsk={activeRoadmapId ? (step, open) => {
          window.dispatchEvent(new CustomEvent<CoachContext>('csa:coach-context', {
            detail: { title: task.title, step, open, href: resumeHref(activeRoadmapId, m.id, task.id, step.id) },
          }));
        } : undefined}
        expanded={expanded}
        busy={busy}
        onExpand={() => setExpandedTask((prev) => ({ ...prev, [m.id]: expanded ? null : task.id }))}
        onToggleTask={() => void updateProgress(m, task)}
        onNextMission={
          task.isCompleted && next && nextSprint
            ? () => {
                setFilter('all');
                setFeatured({ sprint: nextSprint.id, task: next.id });
                setExpandedTask((prev) => ({ ...prev, [nextSprint.id]: next.id }));
                requestAnimationFrame(() => document.getElementById('current-mission')?.focus());
              }
            : undefined
        }
        error={
          saveError?.milestoneId === m.id && saveError.taskId === task.id
            ? saveError.message
            : undefined
        }
        save={(stepId, complete, values) => updateProgress(m, task, stepId, complete, values)}
      />
    );
  }

  return (
    <InternalPageLayout
      maxWidth="100%"
      badge="ROADMAP EXECUTION TRACKER // DAILY SPRINT LOG"
      badgeIcon={<Target size={12} />}
      badgeSecondaryText="Daily Learning & Micro-Task Engine"
      title="Track Roadmap Progress"
      current="track"
    >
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
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.8), 0 0 20px rgba(239, 68, 68, 0.2)',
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
      {!loading && !fetchError && !hasSelectedPath && milestones.length === 0 && (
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
              <Text type="supporting" color="secondary" style={{ maxWidth: 520, lineHeight: 1.6 }}>
                To generate your daily tasks, learning objectives, and weekly milestone sprints,
                explore our interactive trajectory constellation and lock in your target
                destination.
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
        <div className={styles.board}>
          <header className={styles.header}>
            <div>
              <span className={styles.kicker}>Flight plan</span>
              <h1>{targetRole || 'Your roadmap'}</h1>
            </div>
            {roadmaps.length > 1 && (
              <details className={styles.switcher}>
                <summary>
                  Switch roadmap <ChevronDown size={15} />
                </summary>
                <div>
                  {roadmaps.map((r) => (
                    <button
                      type="button"
                      key={r.id}
                      disabled={busy || r.id === activeRoadmapId}
                      onClick={() => handleSwitchRoadmap(r.id)}
                    >
                      {r.targetRole} · {r.progressPercent}%
                    </button>
                  ))}
                </div>
              </details>
            )}
          </header>
          {featuredSprint && featuredTask && (
            <div id="current-mission" tabIndex={-1}>
              {missionCard(featuredSprint, featuredTask, featuredSprint.category)}
            </div>
          )}
          <div className={styles.routeSummary}>
            <progress aria-label="Roadmap completion" value={progressPercent} max={100} />
            <span>
              {progressPercent}% complete · {completedDailyTasks}/{totalDailyTasks} missions ·{' '}
              {completedMilestonesCount}/{milestones.length} sprints
            </span>
          </div>
          <div className={styles.toolbar}>
            <div className={styles.filters} aria-label="Sprint filters">
              {[
                ['all', 'All Sprints', milestones.length],
                ['active', 'In Progress', milestones.length - completedMilestonesCount],
                ['completed', 'Completed', completedMilestonesCount],
              ].map(([key, label, count]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={filter === key}
                  onClick={() => setFilter(String(key))}
                >
                  {label} ({count})
                </button>
              ))}
            </div>
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.textButton}
                onClick={() =>
                  setExpandedMilestones(Object.fromEntries(milestones.map((m) => [m.id, true])))
                }
              >
                Expand all sprints
              </button>
              <button
                type="button"
                className={styles.textButton}
                onClick={() => setExpandedMilestones({})}
              >
                Collapse all
              </button>
            </div>
          </div>
          {filteredMilestones.length === 0 && (
            <p className={styles.empty}>
              {milestones.length ? 'No sprints in this view.' : 'This roadmap has no sprints yet.'}
            </p>
          )}
          {filteredMilestones.map((m) => {
            const open = !!expandedMilestones[m.id];
            const current = currentMission(m);
            const next = current?.steps.find((s) => !s.complete);
            return (
              <section key={m.id} className={styles.sprint}>
                <div className={styles.sprintHead}>
                  <h2 className={styles.sprintHeading}>
                    <button
                      type="button"
                      className={styles.sprintToggle}
                      aria-expanded={open}
                      onClick={() => setExpandedMilestones((prev) => ({ ...prev, [m.id]: !open }))}
                    >
                      <span className={styles.kicker}>
                        {m.week} · {m.category}
                      </span>
                      <span className={styles.sprintName}>{m.title}</span>
                      <span>
                        {m.dailyTasks.filter((t) => t.isCompleted).length}/{m.dailyTasks.length}{' '}
                        missions
                        {!open && next && ` · Up next: ${current?.title} / ${next.title}`}
                      </span>
                    </button>
                  </h2>
                  {!m.dailyTasks.some((task) => task.steps.some((step) => step.id === 'predict-overlap-v1' || step.choices)) && <input
                    type="checkbox"
                    aria-label={`Mark sprint ${m.title} as completed`}
                    checked={m.completed}
                    disabled={busy}
                    onChange={() => void updateProgress(m)}
                  />}
                </div>
                {saveError?.milestoneId === m.id && (!saveError.taskId || !open) && (
                  <p role="alert" className={styles.error}>
                    {saveError.message}
                  </p>
                )}
                {open && (
                  <div className={styles.missions}>
                    {m.description && <p className={styles.description}>{m.description}</p>}
                    {m.dailyTasks.map((task) =>
                      m === featuredSprint && task === featuredTask ? (
                        <a key={task.id} href="#current-mission" className={styles.missionLink}>
                          {task.dayLabel} · Go to current mission
                        </a>
                      ) : (
                        missionCard(m, task)
                      ),
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </InternalPageLayout>
  );
}

export default TrackRoadmapPage;
