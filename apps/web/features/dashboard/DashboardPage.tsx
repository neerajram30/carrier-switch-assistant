'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import dynamic from 'next/dynamic';
import { DashboardAnalyticsChartsSkeleton } from './DashboardAnalyticsChartsSkeleton';

const DashboardAnalyticsCharts = dynamic(
  () => import('./DashboardAnalyticsCharts'),
  {
    ssr: false,
    loading: () => <DashboardAnalyticsChartsSkeleton />,
  }
);
import {
  ArrowRight,
  Compass,
  Flame,
  Layers,
  Sparkles,
  Upload,
  Zap,
} from 'lucide-react';

import { InternalPageLayout } from '@/features/navigation/InternalPageLayout';
import { getAuthHeaders } from '@/lib/auth-headers';
import { readClientCache, writeClientCache } from '@/lib/client-cache';
import { DashboardSkeleton } from './DashboardSkeleton';

interface UserProfile {
  currentRole: string;
  yearsOfExperience: string;
  skills: string[];
  targetRole?: string;
  summary?: string;
}

interface DashboardPageProps {
  initialProfile?: UserProfile;
}

interface StudyMilestone {
  id: string;
  week: string;
  title: string;
  description: string;
  duration: string;
  completed: boolean;
  category: string;
  dailyTasks?: Array<{
    id: string;
    dayNumber: number;
    title: string;
    isCompleted: boolean;
    duration?: string;
    completedAt?: string | null;
  }>;
}

interface ActivityResponse {
  activity: Array<{ date: string; count: number; level: number }>;
  totalActiveDays: number;
  currentStreak: number;
  longestStreak: number;
}

interface BackendMilestoneItem {
  id: string;
  weekRange: string;
  title: string;
  description: string;
  duration: string;
  isCompleted: boolean;
  category: string;
  dailyTasks?: Array<{
    id: string;
    dayNumber: number;
    dayLabel: string;
    title: string;
    learningFocus: string;
    actionItem: string;
    duration: string;
    isCompleted: boolean;
  }>;
}

interface BackendRoadmapResponse {
  id?: string;
  targetRole?: string;
  milestones?: BackendMilestoneItem[];
  roadmaps?: Array<{ id: string; targetRole: string; progressPercent: number }>;
  message?: string;
}

export interface CareerSuggestion {
  id: string;
  title: string;
  description: string;
  fitScore: number;
  matchReason?: string;
  category: string;
  bridgeSkills: string[];
  timelineMonths: number;
  marketDemand?: string;
  salaryRange?: string;
  coreStrengthsUsed?: string[];
}

const DEFAULT_PROFILE: UserProfile = {
  currentRole: '',
  yearsOfExperience: '0',
  skills: [],
  targetRole: '',
  summary: '',
};

async function parseJsonSafely<T = unknown>(res: Response | null | undefined): Promise<T | null> {
  if (!res) return null;
  try {
    if (typeof res.text === 'function') {
      const text = await res.text();
      if (!text || !text.trim()) return null;
      return JSON.parse(text) as T;
    }
    if (typeof res.json === 'function') {
      return (await res.json()) as T;
    }
  } catch {
    return null;
  }
  return null;
}

interface CachedDashboardData {
  profile: UserProfile;
  milestones: StudyMilestone[];
  activityData: ActivityResponse | null;
  roadmaps: Array<{ id: string; targetRole: string; progressPercent: number }>;
  activeRoadmapId: string | null;
  careerSuggestions: CareerSuggestion[];
}

export function DashboardPage({ initialProfile }: DashboardPageProps) {
  const router = useRouter();
  const { data: session, status } = useSession();
  const cachedDashboard = initialProfile ? null : readClientCache<CachedDashboardData>('dashboard');

  // If user session is not found, navigate to login page
  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login');
    }
  }, [status, router]);

  // Synchronize session identifiers into client storage for HTTP request authorization
  useEffect(() => {
    if (session?.user?.id) {
      try {
        localStorage.setItem('csa_user_id', session.user.id);
        if (session.user.apiToken) {
          localStorage.setItem('csa_auth_token', session.user.apiToken);
        }
      } catch {
        // ignore
      }
    }
  }, [session]);

  const [profile, setProfile] = useState<UserProfile>(() => {
    if (initialProfile) return initialProfile;
    if (cachedDashboard?.profile) return cachedDashboard.profile;
    if (typeof window !== 'undefined') {
      try {
        const stored = sessionStorage.getItem('csa_career_profile');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && parsed.currentRole) {
            return {
              ...DEFAULT_PROFILE,
              currentRole: String(parsed.currentRole),
              yearsOfExperience: String(parsed.yearsOfExperience || '0'),
              skills: Array.isArray(parsed.skills) ? (parsed.skills as string[]) : [],
              targetRole: String(parsed.targetRole || ''),
              summary: String(parsed.summary || ''),
            };
          }
        }
      } catch {
        // ignore fallback
      }
    }
    return DEFAULT_PROFILE;
  });
  const [milestones, setMilestones] = useState<StudyMilestone[]>(
    () => cachedDashboard?.milestones ?? [],
  );
  const [activityData, setActivityData] = useState<ActivityResponse | null>(
    () => cachedDashboard?.activityData ?? null,
  );
  const [roadmaps, setRoadmaps] = useState<
    Array<{ id: string; targetRole: string; progressPercent: number }>
  >(() => cachedDashboard?.roadmaps ?? []);
  const [activeRoadmapId, setActiveRoadmapId] = useState<string | null>(
    () => cachedDashboard?.activeRoadmapId ?? null,
  );
  const [careerSuggestions, setCareerSuggestions] = useState<CareerSuggestion[]>(
    () => cachedDashboard?.careerSuggestions ?? [],
  );
  const [roadmapError, setRoadmapError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState<number>(0);
  const [isLoadingDashboard, setIsLoadingDashboard] = useState<boolean>(
    () => !initialProfile && !cachedDashboard,
  );
  const sessionUserId = session?.user?.id ?? null;

  // Load dynamically from backend PostgreSQL database for the authenticated user
  useEffect(() => {
    if (status === 'loading' || status === 'unauthenticated') {
      return;
    }

    let isMounted = true;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    async function fetchUserData() {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const headers = getAuthHeaders(sessionUserId ?? undefined);

      try {
        const [profileRes, roadmapRes, activityRes, pathsRes] = await Promise.all([
          fetch(`${apiUrl}/api/v1/career-profile`, { headers, signal: controller.signal }).catch(() => null),
          fetch(`${apiUrl}/api/v1/roadmap`, { headers, signal: controller.signal }).catch(() => null),
          fetch(`${apiUrl}/api/v1/roadmap/activity`, { headers, signal: controller.signal }).catch(() => null),
          fetch(`${apiUrl}/api/v1/career-paths`, { headers, signal: controller.signal }).catch(() => null),
        ]);

        if (!isMounted) return;

        if (!profileRes && !roadmapRes && !activityRes) {
          setRoadmapError(
            controller.signal.aborted
              ? 'Request timed out while loading your dashboard data. Please check your API connection and retry.'
              : 'Unable to reach the Career Switch API. Showing locally cached data if available.',
          );
          return;
        }

        // Parse all responses in parallel so state updates can be batched atomically
        const [profileData, pathsData, roadmapData, activityDataRes] = await Promise.all([
          profileRes && profileRes.ok ? parseJsonSafely<Record<string, unknown>>(profileRes) : null,
          pathsRes && pathsRes.ok ? parseJsonSafely<CareerSuggestion[]>(pathsRes) : null,
          roadmapRes && roadmapRes.ok ? parseJsonSafely<BackendRoadmapResponse>(roadmapRes) : null,
          activityRes && activityRes.ok ? parseJsonSafely<ActivityResponse>(activityRes) : null,
        ]);

        if (!isMounted) return;

        // 1. Process User Career Profile from Database
        if (profileData && profileData.currentRole) {
          setProfile({
            currentRole: String(profileData.currentRole),
            yearsOfExperience: String(profileData.yearsOfExperience || '0'),
            skills: Array.isArray(profileData.skills) ? (profileData.skills as string[]) : [],
            targetRole: String(profileData.targetRole || ''),
            summary: String(profileData.summary || ''),
          });

          // Persist to session storage for instant reload hydration
          try {
            sessionStorage.setItem('csa_career_profile', JSON.stringify(profileData));
          } catch {
            // ignore
          }
        }

        // 2. Process User Career Suggestions
        if (Array.isArray(pathsData)) {
          setCareerSuggestions(pathsData);
        }

        // 3. Process User Roadmap Milestones & Telemetry
        if (roadmapData && roadmapData.milestones) {
          setMilestones(
            roadmapData.milestones.map((m: BackendMilestoneItem) => {
              let dailyTasks = m.dailyTasks;
              if (!dailyTasks && typeof m.description === 'string') {
                try {
                  const parsed = JSON.parse(m.description);
                  if (Array.isArray(parsed.dailyTasks)) {
                    dailyTasks = parsed.dailyTasks;
                  }
                } catch {
                  // plain text
                }
              }
              return {
                id: m.id,
                week: m.weekRange,
                title: m.title,
                description: m.description,
                duration: m.duration,
                completed: m.isCompleted,
                category: m.category,
                dailyTasks: dailyTasks || [],
              };
            }),
          );
          if (roadmapData.targetRole) {
            setProfile((prev) => ({ ...prev, targetRole: roadmapData.targetRole }));
          }
          if (Array.isArray(roadmapData.roadmaps)) {
            setRoadmaps(roadmapData.roadmaps);
          }
          if (roadmapData.id) {
            setActiveRoadmapId(roadmapData.id);
          }
        } else if (roadmapRes && !roadmapRes.ok) {
          const errData = (await parseJsonSafely<{ message?: string }>(roadmapRes)) || {};
          setRoadmapError(errData.message || `API error (${roadmapRes.status})`);
        } else if (profileRes && !profileRes.ok && profileRes.status !== 404) {
          const errData = (await parseJsonSafely<{ message?: string }>(profileRes)) || {};
          setRoadmapError(errData.message || `Failed to load profile (${profileRes.status})`);
        }

        // 4. Process Learning Streak Activity
        if (activityRes && activityRes.ok) {
          setActivityData(activityDataRes);
        }

        // Persist dashboard snapshot in client session cache for zero-skeleton revisit
        if (profileData && profileData.currentRole) {
          const nextProfile: UserProfile = {
            currentRole: String(profileData.currentRole),
            yearsOfExperience: String(profileData.yearsOfExperience || '0'),
            skills: Array.isArray(profileData.skills) ? (profileData.skills as string[]) : [],
            targetRole: roadmapData?.targetRole || String(profileData.targetRole || ''),
            summary: String(profileData.summary || ''),
          };
          const mappedMilestones: StudyMilestone[] =
            roadmapData && roadmapData.milestones
              ? roadmapData.milestones.map((m: BackendMilestoneItem) => {
                  let dailyTasks = m.dailyTasks;
                  if (!dailyTasks && typeof m.description === 'string') {
                    try {
                      const parsed = JSON.parse(m.description);
                      if (Array.isArray(parsed.dailyTasks)) {
                        dailyTasks = parsed.dailyTasks;
                      }
                    } catch {
                      // plain text
                    }
                  }
                  return {
                    id: m.id,
                    week: m.weekRange,
                    title: m.title,
                    description: m.description,
                    duration: m.duration,
                    completed: m.isCompleted,
                    category: m.category,
                    dailyTasks: dailyTasks || [],
                  };
                })
              : [];
          writeClientCache<CachedDashboardData>('dashboard', {
            profile: nextProfile,
            milestones: mappedMilestones,
            activityData: activityRes && activityRes.ok ? activityDataRes : null,
            roadmaps: Array.isArray(roadmapData?.roadmaps) ? roadmapData.roadmaps : [],
            activeRoadmapId: roadmapData?.id || null,
            careerSuggestions: Array.isArray(pathsData) ? pathsData : [],
          });
        }
      } catch (err: unknown) {
        if (!isMounted) return;
        setRoadmapError(err instanceof Error ? err.message : 'Failed to connect to API');
      } finally {
        clearTimeout(timeoutId);
        if (isMounted) {
          setIsLoadingDashboard(false);
        }
      }
    }

    void fetchUserData();

    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [sessionUserId, status, initialProfile, retryCount]);

  const handleSelectDashboardRoadmap = async (roadmapId: string) => {
    setActiveRoadmapId(roadmapId);
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    try {
      const res = await fetch(`${apiUrl}/api/v1/roadmap?roadmapId=${encodeURIComponent(roadmapId)}`, {
        headers: getAuthHeaders(session?.user?.id),
      });
      if (res.ok) {
        const data = await parseJsonSafely<BackendRoadmapResponse>(res);
        if (data && data.milestones) {
          setMilestones(
            data.milestones.map((m: BackendMilestoneItem) => ({
              id: m.id,
              week: m.weekRange,
              title: m.title,
              description: m.description,
              duration: m.duration,
              completed: m.isCompleted,
              category: m.category,
              dailyTasks: m.dailyTasks || [],
            })),
          );
          if (data.targetRole) {
            setProfile((prev) => ({ ...prev, targetRole: data.targetRole }));
          }
        }
      }
    } catch {
      // Keep current
    }
  };

  const hasSelectedPath = Boolean(profile.targetRole && profile.targetRole.trim().length > 0);
  const targetRole = profile.targetRole;
  const skills = profile.skills;

  const completedCount = milestones.filter((m) => m.completed).length;
  const progressPercent = milestones.length > 0 ? Math.round((completedCount / milestones.length) * 100) : 0;

  // Derive weekly task completion data for Astryx bar chart
  const weeklyVelocityData = useMemo(() => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    // If activityData is present, use last 7 days from API
    if (activityData && activityData.activity && activityData.activity.length >= 7) {
      const recent7 = activityData.activity.slice(-7);
      return recent7.map((item) => {
        const dayDate = new Date(item.date);
        const dayIdx = (dayDate.getDay() + 6) % 7; // Monday = 0
        return {
          day: days[dayIdx] || 'Day',
          tasks: item.count,
        };
      });
    }

    // Count real completed daily tasks across milestones
    let totalDone = 0;
    milestones.forEach((m) => {
      if (m.dailyTasks) {
        totalDone += m.dailyTasks.filter((t) => t.isCompleted).length;
      } else if (m.completed) {
        totalDone += 5;
      }
    });

    const weights = [0.2, 0.25, 0.15, 0.25, 0.15, 0, 0];
    return days.map((day, idx) => ({
      day,
      tasks: totalDone > 0 ? Math.max(0, Math.round(totalDone * weights[idx])) : 0,
    }));
  }, [milestones, activityData]);

  // Derive sprint stage trajectory for Astryx line/area chart
  const sprintTrajectoryData = useMemo(() => {
    if (milestones.length === 0) {
      return [];
    }
    let cumulative = 0;
    const step = 100 / milestones.length;
    return milestones.map((m, idx) => {
      if (m.completed) cumulative += step;
      return {
        sprint: `Sprint ${idx + 1}`,
        readiness: Math.min(100, Math.round(cumulative)),
      };
    });
  }, [milestones]);

  // Total study hours
  const totalEstimatedHours = useMemo(() => {
    return milestones.reduce((acc, m) => {
      const match = m.duration?.match(/\d+/);
      return acc + (match ? parseInt(match[0], 10) : 0);
    }, 0);
  }, [milestones]);

  const completedEstimatedHours = useMemo(() => {
    return milestones
      .filter((m) => m.completed)
      .reduce((acc, m) => {
        const match = m.duration?.match(/\d+/);
        return acc + (match ? parseInt(match[0], 10) : 0);
      }, 0);
  }, [milestones]);

  const [fallbackHeatmapDays] = useState(() => {
    const days: Array<{ date: string; count: number; level: number }> = [];
    const now = new Date();
    for (let i = 83; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      days.push({ date: d.toISOString().split('T')[0], count: 0, level: 0 });
    }
    return days;
  });

  // 12-week heatmap data (84 days)
  const heatmapDays = useMemo(() => {
    if (activityData && activityData.activity && activityData.activity.length > 0) {
      return activityData.activity;
    }
    return fallbackHeatmapDays;
  }, [activityData, fallbackHeatmapDays]);

  // Group 84 days into 12 columns of 7 rows (weeks)
  const heatmapWeeks = useMemo(() => {
    const weeks: Array<Array<{ date: string; count: number; level: number }>> = [];
    for (let i = 0; i < heatmapDays.length; i += 7) {
      weeks.push(heatmapDays.slice(i, i + 7));
    }
    return weeks;
  }, [heatmapDays]);

  // Radial gauge geometry calculation (circumference: 2 * PI * 34 ≈ 213.6)
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progressPercent / 100) * circumference;

  // Heatmap block color resolver based on level (0-4)
  const getCellColor = (level: number) => {
    switch (level) {
      case 1:
        return 'rgba(152, 164, 247, 0.35)'; // Light periwinkle
      case 2:
        return 'rgba(91, 99, 211, 0.65)';  // Iris Blue
      case 3:
        return '#7C87F7';                   // Bright Periwinkle
      case 4:
        return '#86EFAC';                   // Mint success
      default:
        return 'var(--color-void-black, #0f101a)';
    }
  };

  return (
    <InternalPageLayout
      badge="Dashboard"
      title="Roadmap study progress"
      current="dashboard"
      maxWidth='100%'
    >
      {isLoadingDashboard ? (
        <DashboardSkeleton />
      ) : (
        <>
      {roadmapError && !profile.currentRole ? (
        <Card
          variant="default"
          elevation="low"
          style={{
            background: 'rgba(21, 22, 33, 0.95)',
            border: '1.5px solid rgba(239, 68, 68, 0.45)',
            padding: '32px 24px',
            borderRadius: 16,
            textAlign: 'center',
          }}
        >
          <VStack gap={3} align="center">
            <Heading level={3} weight="semibold" style={{ color: '#ffffff' }}>
              Unable to Load Dashboard Data
            </Heading>
            <Text type="supporting" style={{ color: '#FCA5A5', maxWidth: 520 }}>
              {roadmapError}
            </Text>
            <button
              type="button"
              onClick={() => {
                setIsLoadingDashboard(true);
                setRoadmapError(null);
                setRetryCount((prev) => prev + 1);
              }}
              style={{
                background:
                  'linear-gradient(353deg, rgb(91, 99, 211) 17.51%, rgb(124, 135, 247) 183.08%)',
                color: '#ffffff',
                border: 'none',
                borderRadius: 9999,
                padding: '9px 22px',
                fontSize: '0.84rem',
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              Retry
            </button>
          </VStack>
        </Card>
      ) : (
        <>
      {roadmapError && (
        <div
          role="alert"
          style={{
            background: 'rgba(239, 68, 68, 0.12)',
            border: '1px solid rgba(239, 68, 68, 0.35)',
            borderRadius: 12,
            padding: '12px 18px',
            color: '#FCA5A5',
            fontSize: '0.82rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontWeight: 600 }}>Sync Warning:</span>
            <span>{roadmapError}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setIsLoadingDashboard(true);
              setRoadmapError(null);
              setRetryCount((prev) => prev + 1);
            }}
            style={{
              background: 'rgba(239, 68, 68, 0.18)',
              border: '1px solid rgba(239, 68, 68, 0.4)',
              borderRadius: 9999,
              padding: '4px 12px',
              fontSize: '0.75rem',
              fontWeight: 500,
              color: '#FECACA',
              cursor: 'pointer',
            }}
          >
            Retry
          </button>
        </div>
      )}

      {/* Wireframe Hero Card: Minimal Profile Baseline */}
      <Card
        variant="default"
        elevation="low"
        style={{
          background: 'var(--color-carbon-surface, #151621)',
          border: '1px solid var(--color-gunmetal, #1f2433)',
          boxShadow: 'var(--shadow-subtle, rgba(255, 255, 255, 0.25) 0px 1px 3px 0px inset)',
          padding: '20px clamp(16px, 2.5vw, 26px)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 20,
          }}
        >
          <div
            style={{
              flex: '1 1 320px',
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <h2
              style={{
                fontFamily:
                  'var(--font-helvetica-now-display, "Helvetica Now Display", "Inter", sans-serif)',
                fontSize: 'clamp(1.2rem, 2vw, 1.45rem)',
                fontWeight: 600,
                color: 'var(--color-pure-white, #ffffff)',
                letterSpacing: '-0.02em',
                lineHeight: 1.25,
                margin: 0,
              }}
            >
              Transition Trajectory &amp; Study Dashboard
            </h2>

            {/* Origin -> Destination Horizon Pills (Single Line Layout) */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                width: '100%',
                minWidth: 0,
                marginTop: 4,
              }}
            >
              {/* Current Origin Baseline */}
              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: '8px 12px',
                  borderRadius: 10,
                  background: 'var(--color-void-black, #0f101a)',
                  border: '1px solid var(--color-gunmetal, #1f2433)',
                  boxSizing: 'border-box',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 6,
                    marginBottom: 2,
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.64rem',
                      fontWeight: 600,
                      color: 'var(--color-muted-steel, #646e87)',
                      letterSpacing: '0.06em',
                      textTransform: 'uppercase',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    Current Origin Baseline
                  </span>
                  <Link href="/onboarding" prefetch={false} style={{ textDecoration: 'none', flexShrink: 0 }}>
                    <span
                      style={{
                        fontSize: '0.66rem',
                        color: 'var(--color-periwinkle-glow, #98a4f7)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                        cursor: 'pointer',
                      }}
                    >
                      <Upload size={10} />
                      Re-upload
                    </span>
                  </Link>
                </div>
                <div
                  style={{
                    fontSize: '0.86rem',
                    fontWeight: 600,
                    color: 'var(--color-pure-white, #ffffff)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                  title={
                    profile.currentRole
                      ? `${profile.currentRole} (${profile.yearsOfExperience} yrs)`
                      : 'No Baseline Profile Set'
                  }
                >
                  {profile.currentRole
                    ? `${profile.currentRole} (${profile.yearsOfExperience} yrs)`
                    : 'No Baseline Profile Set'}
                </div>
              </div>

              {/* Transition Arrow Indicator */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  color: 'var(--color-periwinkle-glow, #98a4f7)',
                  padding: '0 2px',
                }}
                aria-hidden="true"
              >
                <ArrowRight size={16} />
              </div>

              {/* Target Horizon */}
              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: '8px 12px',
                  borderRadius: 10,
                  background: hasSelectedPath
                    ? 'rgba(91, 99, 211, 0.12)'
                    : 'rgba(255, 255, 255, 0.03)',
                  border: hasSelectedPath
                    ? '1px solid rgba(152, 164, 247, 0.35)'
                    : '1px dashed var(--color-gunmetal, #1f2433)',
                  boxSizing: 'border-box',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 6,
                    marginBottom: 2,
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.64rem',
                      fontWeight: 600,
                      color: hasSelectedPath
                        ? 'var(--color-periwinkle-glow, #98a4f7)'
                        : 'var(--color-muted-steel, #646e87)',
                      letterSpacing: '0.06em',
                      textTransform: 'uppercase',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    Target Horizon{roadmaps.length > 1 ? ` (${roadmaps.length} Active)` : ''}
                  </span>

                  {roadmaps.length > 1 && (
                    <select
                      value={activeRoadmapId || ''}
                      onChange={(e) => void handleSelectDashboardRoadmap(e.target.value)}
                      aria-label="Select active roadmap"
                      style={{
                        background: 'rgba(21, 22, 33, 0.95)',
                        border: '1px solid rgba(152, 164, 247, 0.3)',
                        color: '#98a4f7',
                        fontSize: '0.66rem',
                        borderRadius: 4,
                        padding: '1px 4px',
                        cursor: 'pointer',
                        flexShrink: 0,
                        maxWidth: 110,
                      }}
                    >
                      {roadmaps.map((r) => (
                        <option key={r.id} value={r.id} style={{ background: '#151621', color: '#ffffff' }}>
                          {r.targetRole} ({r.progressPercent}%)
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div
                  style={{
                    fontSize: '0.86rem',
                    fontWeight: 600,
                    color: hasSelectedPath
                      ? 'var(--color-pure-white, #ffffff)'
                      : 'var(--color-frost, #c9d3ee)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                  title={hasSelectedPath ? targetRole : 'No Path Selected Yet (Pick in Explore Paths)'}
                >
                  {hasSelectedPath ? targetRole : 'No Path Selected Yet (Pick in Explore Paths)'}
                </div>
              </div>
            </div>
          </div>

          {/* Graphical Radial Progress Arc Gauge */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              padding: '16px 22px',
              borderRadius: 14,
              background: 'var(--color-void-black, #0f101a)',
              border: '1px solid var(--color-gunmetal, #1f2433)',
            }}
          >
            <div style={{ position: 'relative', width: 80, height: 80 }}>
              <svg width="80" height="80" viewBox="0 0 80 80" style={{ transform: 'rotate(-90deg)' }}>
                {/* Background Track */}
                <circle
                  cx="40"
                  cy="40"
                  r={radius}
                  fill="transparent"
                  stroke="#1f2433"
                  strokeWidth="7"
                />
                {/* Active Progress Arc */}
                <circle
                  cx="40"
                  cy="40"
                  r={radius}
                  fill="transparent"
                  stroke={hasSelectedPath ? (progressPercent > 70 ? '#86EFAC' : '#98a4f7') : '#646e87'}
                  strokeWidth="7"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dashoffset 0.8s ease-in-out' }}
                />
              </svg>
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexDirection: 'column',
                }}
              >
                <span
                  style={{
                    fontSize: '1.25rem',
                    fontWeight: 800,
                    lineHeight: 1,
                    color: hasSelectedPath ? '#ffffff' : 'var(--color-muted-steel, #646e87)',
                  }}
                >
                  {progressPercent}%
                </span>
              </div>
            </div>

            <VStack gap={0} align="start">
              <Text type="body" weight="semibold">
                {hasSelectedPath ? 'Roadmap Completed' : 'Study Progress'}
              </Text>
              <Text type="supporting" color="secondary" style={{ fontSize: '0.75rem' }}>
                {hasSelectedPath
                  ? `${completedCount} of ${milestones.length} milestones finished`
                  : 'Awaiting path selection'}
              </Text>
              {hasSelectedPath && (
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    marginTop: 4,
                    fontSize: '0.72rem',
                    color: '#86EFAC',
                  }}
                >
                  <Flame size={12} />
                  <span>{completedEstimatedHours} / {totalEstimatedHours} hrs logged</span>
                </div>
              )}
            </VStack>
          </div>
        </div>
      </Card>

      {/* SECTION: Tailored Career Trajectory Suggestions */}
      {careerSuggestions.length > 0 && (
        <Card
          variant="default"
          elevation="low"
          style={{
            background: 'var(--color-carbon-surface, #151621)',
            border: '1px solid var(--color-gunmetal, #1f2433)',
            boxShadow: 'var(--shadow-subtle, rgba(255, 255, 255, 0.25) 0px 1px 3px 0px inset)',
            padding: '22px 26px',
            width: '100%',
          }}
        >
          <VStack gap={4}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Sparkles size={18} style={{ color: 'var(--color-periwinkle-glow, #98a4f7)' }} />
                <Heading level={3} weight="medium">
                  Tailored Career Suggestions
                </Heading>
              </div>
              <Link href="/explore" prefetch={false} style={{ textDecoration: 'none' }}>
                <span style={{ fontSize: '0.8rem', color: '#98a4f7', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <span>View Full Constellation</span>
                  <Compass size={14} />
                </span>
              </Link>
            </div>

            <Text type="supporting" color="secondary" style={{ fontSize: '0.85rem' }}>
              Dynamic career trajectories generated specifically from your verified background and experience:
            </Text>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: 16,
                width: '100%',
              }}
            >
              {careerSuggestions.slice(0, 3).map((path) => {
                const isSelected = profile.targetRole?.toLowerCase() === path.title.toLowerCase();
                return (
                  <div
                    key={path.id}
                    style={{
                      background: isSelected ? 'rgba(91, 99, 211, 0.12)' : 'var(--color-void-black, #0f101a)',
                      border: isSelected ? '1px solid var(--color-periwinkle-glow, #98a4f7)' : '1px solid var(--color-gunmetal, #1f2433)',
                      borderRadius: 12,
                      padding: '16px 18px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 12,
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                        <span style={{ fontSize: '0.96rem', fontWeight: 600, color: '#ffffff' }}>
                          {path.title}
                        </span>
                        <span
                          style={{
                            fontSize: '0.74rem',
                            fontWeight: 600,
                            color: path.fitScore >= 80 ? '#86EFAC' : '#98a4f7',
                            background: 'rgba(255, 255, 255, 0.05)',
                            padding: '2px 8px',
                            borderRadius: 9999,
                          }}
                        >
                          {path.fitScore}% Fit
                        </span>
                      </div>
                      <p style={{ fontSize: '0.8rem', color: '#94A3B8', margin: 0, lineHeight: 1.4 }}>
                        {path.description}
                      </p>
                    </div>

                    {path.bridgeSkills && path.bridgeSkills.length > 0 && (
                      <div>
                        <span style={{ fontSize: '0.72rem', color: '#646e87', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                          Key Bridge Skills:
                        </span>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                          {path.bridgeSkills.slice(0, 3).map((skill) => (
                            <span
                              key={skill}
                              style={{
                                fontSize: '0.72rem',
                                padding: '2px 6px',
                                borderRadius: 4,
                                background: 'rgba(255, 255, 255, 0.06)',
                                color: '#c9d3ee',
                              }}
                            >
                              {skill}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 4 }}>
                      <span style={{ fontSize: '0.75rem', color: '#646e87' }}>
                        ⏱ ~{path.timelineMonths || 4} months
                      </span>
                      <Link href={`/track?roadmapId=${encodeURIComponent(path.id)}`} prefetch={false} style={{ textDecoration: 'none' }}>
                        <button
                          type="button"
                          style={{
                            background: isSelected ? '#86EFAC' : 'rgba(91, 99, 211, 0.25)',
                            color: isSelected ? '#0f101a' : '#ffffff',
                            border: 'none',
                            borderRadius: 6,
                            padding: '5px 12px',
                            fontSize: '0.76rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          {isSelected ? 'Active Path' : 'Select Path →'}
                        </button>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </VStack>
        </Card>
      )}

      {/* MINIMAL DETAILS STATE: When user hasn't selected a path yet */}
      {!hasSelectedPath ? (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-5 w-full">
          {/* Primary Action Hero Callout: Choose Your Target Career Path */}
          <div
            style={{
              background: 'var(--color-carbon-surface, #151621)',
              border: '1px solid var(--color-periwinkle-glow, #98a4f7)',
              boxShadow:
                '0 0 25px rgba(152, 164, 247, 0.12), var(--shadow-subtle, rgba(255, 255, 255, 0.25) 0px 1px 3px 0px inset)',
              borderRadius: 16,
              padding: '32px 28px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 20,
            }}
          >
            <VStack gap={3}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 10px',
                  borderRadius: 9999,
                  background: 'rgba(91, 99, 211, 0.18)',
                  color: 'var(--color-periwinkle-glow, #98a4f7)',
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  width: 'fit-content',
                }}
              >
                <Sparkles size={14} />
                <span>STEP 2: CHOOSE YOUR CAREER PATH</span>
              </div>

              <Heading level={2} weight="semibold" style={{ fontSize: '1.45rem', margin: 0 }}>
                Ready to select your target transition horizon
              </Heading>

              <Text type="supporting" color="secondary" style={{ fontSize: '0.9rem', lineHeight: 1.6 }}>
                Your baseline profile is confirmed with <strong style={{ color: '#ffffff' }}>{skills.length} verified skills</strong> and <strong style={{ color: '#ffffff' }}>{profile.yearsOfExperience} years of experience</strong> as a {profile.currentRole}.
                <br />
                To unlock your personalized study roadmap, weekly completion analytics, and graphical flight deck metrics, explore our interactive constellation of 8+ engineering career options.
              </Text>
            </VStack>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Link href="/explore" prefetch={false} style={{ textDecoration: 'none' }}>
                <button
                  type="button"
                  style={{
                    background: 'linear-gradient(353deg, rgb(91, 99, 211) 17.51%, rgb(124, 135, 247) 183.08%)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: 9999,
                    padding: '12px 26px',
                    fontSize: '0.94rem',
                    fontWeight: 500,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    boxShadow: 'var(--shadow-subtle, rgba(255, 255, 255, 0.25) 0px 1px 3px 0px inset)',
                  }}
                >
                  <Compass size={16} />
                  <span>Explore Career Paths Constellation →</span>
                </button>
              </Link>
            </div>
          </div>

          {/* Right Column: Verified Baseline Skills */}
          <div
            style={{
              background: 'var(--color-carbon-surface, #151621)',
              border: '1px solid var(--color-gunmetal, #1f2433)',
              boxShadow: 'var(--shadow-subtle, rgba(255, 255, 255, 0.25) 0px 1px 3px 0px inset)',
              borderRadius: 14,
              padding: 22,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Layers size={16} style={{ color: 'var(--color-periwinkle-glow, #98a4f7)' }} />
                <Heading level={3} weight="medium" style={{ fontSize: '0.98rem', margin: 0 }}>
                  Verified Baseline Skills ({skills.length})
                </Heading>
              </div>
              <span style={{ fontSize: '0.72rem', color: '#86EFAC' }}>Verified</span>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {skills.map((skill) => (
                <Token key={skill} label={skill} size="sm" />
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* GRAPHICAL DASHBOARD: Graphical completion visualizations */
        <VStack gap={5} width="100%">
          {/* SECTION 2: Graphical Analytics Grid Powered by @astryxdesign/charts (Lazy-Loaded) */}
          <DashboardAnalyticsCharts
            weeklyVelocityData={weeklyVelocityData}
            sprintTrajectoryData={sprintTrajectoryData}
            targetRole={targetRole}
          />

          {/* SECTION 3: 12-Week Study Streak Activity Matrix (Heatmap) */}
          <Card
            variant="default"
            elevation="low"
            style={{
              background: 'var(--color-carbon-surface, #151621)',
              border: '1px solid var(--color-gunmetal, #1f2433)',
              padding: '22px 24px',
              contentVisibility: 'auto',
              containIntrinsicSize: '240px',
            }}
          >
            <VStack gap={3}>
              <HStack justify="between" align="center" wrap="wrap">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Zap size={18} style={{ color: '#FBBF24' }} />
                  <Heading level={3} weight="medium">
                    12-Week Study Streak &amp; Habit Matrix
                  </Heading>
                </div>
                <HStack gap={4} align="center">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem' }}>
                    <span style={{ color: 'var(--color-muted-steel, #646e87)' }}>Current Streak:</span>
                    <span style={{ color: '#FBBF24', fontWeight: 700 }}>
                      🔥 {activityData?.currentStreak ?? 0} days
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem' }}>
                    <span style={{ color: 'var(--color-muted-steel, #646e87)' }}>Total Active:</span>
                    <span style={{ color: '#86EFAC', fontWeight: 700 }}>
                      {activityData?.totalActiveDays ?? 0} days
                    </span>
                  </div>
                </HStack>
              </HStack>

              <Text type="supporting" color="secondary" style={{ fontSize: '0.8rem' }}>
                Consistency heatmap displaying daily task completions across the last 84 days.
              </Text>

              {/* Heatmap Grid Matrix */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '16px 18px',
                  borderRadius: 12,
                  background: 'var(--color-void-black, #0f101a)',
                  border: '1px solid var(--color-gunmetal, #1f2433)',
                  overflowX: 'auto',
                }}
              >
                {/* 12 Columns (Weeks) */}
                {heatmapWeeks.map((week, wIdx) => (
                  <div key={wIdx} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {week.map((day, dIdx) => (
                      <div
                        key={dIdx}
                        title={`${day.date}: ${day.count} tasks completed`}
                        style={{
                          width: 15,
                          height: 15,
                          borderRadius: 3,
                          background: getCellColor(day.level),
                          border: day.level === 0 ? '1px solid #1f2433' : '1px solid transparent',
                          cursor: 'pointer',
                        }}
                      />
                    ))}
                  </div>
                ))}

                {/* Heatmap Legend */}
                <div
                  style={{
                    marginLeft: 'auto',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: '0.7rem',
                    color: 'var(--color-muted-steel, #646e87)',
                  }}
                >
                  <span>Less</span>
                  <div style={{ width: 12, height: 12, borderRadius: 2, background: 'var(--color-void-black, #0f101a)', border: '1px solid #1f2433' }} />
                  <div style={{ width: 12, height: 12, borderRadius: 2, background: 'rgba(152, 164, 247, 0.35)' }} />
                  <div style={{ width: 12, height: 12, borderRadius: 2, background: 'rgba(91, 99, 211, 0.65)' }} />
                  <div style={{ width: 12, height: 12, borderRadius: 2, background: '#7C87F7' }} />
                  <div style={{ width: 12, height: 12, borderRadius: 2, background: '#86EFAC' }} />
                  <span>More</span>
                </div>
              </div>
            </VStack>
          </Card>

          {/* SECTION 4: Calibrated Horizon Competency Badges */}
          <Card
            variant="default"
            elevation="low"
            style={{
              background: 'var(--color-carbon-surface, #151621)',
              border: '1px solid var(--color-gunmetal, #1f2433)',
              padding: '20px 24px',
              contentVisibility: 'auto',
              containIntrinsicSize: '160px',
            }}
          >
            <VStack gap={3}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Heading level={3} weight="medium">
                  Calibrated Target Competencies {targetRole ? `(${targetRole})` : ''}
                </Heading>
                <span style={{ fontSize: '0.74rem', color: 'var(--color-muted-steel, #646e87)' }}>
                  Total {skills.length} core requirements
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {skills.length > 0 ? (
                  skills.map((s) => (
                    <Token key={s} label={s} size="sm" />
                  ))
                ) : (
                  <Text type="supporting" color="secondary">
                    No competencies calibrated yet. Upload your resume to extract skills.
                  </Text>
                )}
              </div>
            </VStack>
          </Card>
        </VStack>
      )}
        </>
      )}
        </>
      )}
    </InternalPageLayout>
  );
}

export default DashboardPage;
