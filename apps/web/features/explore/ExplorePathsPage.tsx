'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  AlertTriangle,
  BrainCircuit,
  Cloud,
  Compass,
  Cpu,
  Database,
  GitBranch,
  Network,
  Rocket,
  Shield,
} from 'lucide-react';

import { InternalPageLayout } from '@/features/navigation/InternalPageLayout';
import { useSidebar } from '@/features/navigation/SidebarContext';
import { getAuthHeaders } from '@/lib/auth-headers';
import {
  invalidateClientCache,
  readClientCache,
  writeClientCache,
} from '@/lib/client-cache';
import { isGeneratingRoadmap, useRoadmapGeneration } from '@/features/track/useRoadmapGeneration';
import { ExplorePathDrawer } from './ExplorePathDrawer';
import { ExplorePathsMobileView } from './ExplorePathsMobileView';

export interface CareerPathOption {
  id: string;
  title: string;
  matchScore: number;
  category: string;
  icon: React.ReactNode;
  timeline: string;
  marketDemand: 'Very High' | 'High' | 'Explosive' | 'Moderate' | string;
  salaryRange: string;
  description: string;
  bridgeSkills: string[];
  x: number;
  y: number;
}

export interface RawCareerPathResponse {
  id?: string;
  title?: string;
  category?: string;
  matchScore?: number;
  timeline?: string;
  marketDemand?: string;
  salaryRange?: string;
  description?: string;
  bridgeSkills?: string[];
}

export interface ActiveRoadmapSummary {
  id: string;
  targetRole: string;
  progressPercent: number;
}

function getPathIcon(category?: string, title?: string) {
  const text = `${category || ''} ${title || ''}`.toLowerCase();
  if (text.includes('cloud') || text.includes('aws') || text.includes('gcp') || text.includes('azure')) {
    return <Cloud size={16} />;
  }
  if (text.includes('ai') || text.includes('ml') || text.includes('agent') || text.includes('learning')) {
    return <BrainCircuit size={16} />;
  }
  if (text.includes('staff') || text.includes('principal') || text.includes('lead') || text.includes('leader')) {
    return <Rocket size={16} />;
  }
  if (text.includes('sre') || text.includes('reliability') || text.includes('performance')) {
    return <Cpu size={16} />;
  }
  if (text.includes('devops') || text.includes('platform') || text.includes('infra') || text.includes('gitops')) {
    return <GitBranch size={16} />;
  }
  if (text.includes('data') || text.includes('database') || text.includes('streaming') || text.includes('analytics')) {
    return <Database size={16} />;
  }
  if (text.includes('security') || text.includes('devsecops') || text.includes('cyber')) {
    return <Shield size={16} />;
  }
  if (text.includes('manager') || text.includes('engineering manager') || text.includes('network')) {
    return <Network size={16} />;
  }
  return <Compass size={16} />;
}

interface CachedExploreData {
  careerPaths: CareerPathOption[];
  activeRoadmaps: ActiveRoadmapSummary[];
}

export function ExplorePathsPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const { generation, refresh } = useRoadmapGeneration();
  const { isMobile: sidebarIsMobile } = useSidebar();
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(max-width: 1023px)');
    const syncViewport = () => setIsMobileViewport(mq.matches);
    syncViewport();

    try {
      mq.addEventListener('change', syncViewport);
      return () => mq.removeEventListener('change', syncViewport);
    } catch {
      mq.addListener(syncViewport);
      return () => mq.removeListener(syncViewport);
    }
  }, []);

  const isMobile = sidebarIsMobile || isMobileViewport;
  const cachedExplore = readClientCache<CachedExploreData>('explore:paths');

  const [careerPaths, setCareerPaths] = useState<CareerPathOption[]>(
    () => cachedExplore?.careerPaths ?? [],
  );
  const [activeRoadmaps, setActiveRoadmaps] = useState<ActiveRoadmapSummary[]>(
    () => cachedExplore?.activeRoadmaps ?? [],
  );
  const [loadingPaths, setLoadingPaths] = useState<boolean>(() => !cachedExplore);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [pendingPath, setPendingPath] = useState<CareerPathOption | null>(null);
  const [submitError, setSubmitError] = useState<{ pathId: string; message: string } | null>(null);
  const [drawerPathId, setDrawerPathId] = useState<string | null>(null);
  const [hoveredBubbleId, setHoveredBubbleId] = useState<string | null>(null);

  const requestInFlight = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const [reloadTrigger, setReloadTrigger] = useState(0);

  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    async function loadPaths() {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

      try {
        const [pathsRes, roadmapRes] = await Promise.all([
          fetch(`${apiUrl}/api/v1/career-paths`, {
            headers: getAuthHeaders(),
            signal: controller.signal,
          }),
          fetch(`${apiUrl}/api/v1/roadmap`, {
            headers: getAuthHeaders(),
            signal: controller.signal,
          }),
        ]);

        let rawPaths: RawCareerPathResponse[] = [];
        if (pathsRes.ok) {
          rawPaths = await pathsRes.json();
        } else {
          // Check session storage for career profile suggested paths fallback
          if (typeof window !== 'undefined') {
            try {
              const stored = sessionStorage.getItem('csa_career_profile');
              if (stored) {
                const parsed = JSON.parse(stored);
                if (Array.isArray(parsed.suggestedPaths) && parsed.suggestedPaths.length > 0) {
                  rawPaths = parsed.suggestedPaths;
                }
              }
            } catch {
              // ignore
            }
          }

          if (!rawPaths || rawPaths.length === 0) {
            const errJson = await pathsRes.json().catch(() => ({}));
            const msg =
              errJson.message ||
              `Failed to fetch career paths (${pathsRes.status} ${pathsRes.statusText})`;
            throw new Error(msg);
          }
        }

        if (!Array.isArray(rawPaths) || rawPaths.length === 0) {
          throw new Error(
            'No career paths generated yet. Please upload your resume or calibrate your technical baseline.',
          );
        }

        let activeList: ActiveRoadmapSummary[] = [];
        if (roadmapRes.ok) {
          const roadmapData = await roadmapRes.json();
          if (roadmapData) {
            if (Array.isArray(roadmapData.roadmaps)) {
              activeList = roadmapData.roadmaps.map((r: { id: string; targetRole: string; progressPercent: number }) => ({
                id: r.id,
                targetRole: r.targetRole,
                progressPercent: r.progressPercent ?? 0,
              }));
            } else if (roadmapData.targetRole) {
              activeList = [
                {
                  id: roadmapData.id || '',
                  targetRole: roadmapData.targetRole,
                  progressPercent: roadmapData.progressPercent ?? 0,
                },
              ];
            }
          }
        }
        setActiveRoadmaps(activeList);

        const total = rawPaths.length;
        const computedPaths: CareerPathOption[] = rawPaths.map((item, index) => {
          const angle = (index / total) * 2 * Math.PI - Math.PI / 2;
          const x = Math.round(250 * Math.cos(angle));
          const y = Math.round(145 * Math.sin(angle));
          const id = typeof item.id === 'string' && item.id.trim() ? item.id : `path-${index}`;
          const title = typeof item.title === 'string' && item.title.trim() ? item.title : 'Specialized Software Engineer';
          const category = typeof item.category === 'string' && item.category.trim() ? item.category.trim() : 'Engineering & Systems';
          const matchScore =
            typeof item.matchScore === 'number' && !isNaN(item.matchScore)
              ? Math.min(99, Math.max(40, Math.round(item.matchScore)))
              : 75 + ((index * 7) % 20);
          const timeline = typeof item.timeline === 'string' && item.timeline.trim() ? item.timeline : '3 - 6 Months';
          const marketDemand =
            typeof item.marketDemand === 'string' &&
            ['Explosive', 'Very High', 'High', 'Moderate'].includes(item.marketDemand)
              ? item.marketDemand
              : 'High';
          const salaryRange =
            typeof item.salaryRange === 'string' && item.salaryRange.includes('$')
              ? item.salaryRange
              : '$140k - $190k';
          const description =
            typeof item.description === 'string' && item.description.trim()
              ? item.description
              : 'Target technical trajectory aligned with your verified background and engineering competencies.';
          const bridgeSkills =
            Array.isArray(item.bridgeSkills) && item.bridgeSkills.length > 0
              ? item.bridgeSkills.filter(Boolean).map(String)
              : ['System Design', 'Cloud Architecture', 'Distributed Systems'];

          return {
            id,
            title,
            category,
            matchScore,
            timeline,
            marketDemand,
            salaryRange,
            description,
            bridgeSkills,
            icon: getPathIcon(category, title),
            x,
            y,
          };
        });

        setCareerPaths(computedPaths);
        writeClientCache<CachedExploreData>('explore:paths', {
          careerPaths: computedPaths,
          activeRoadmaps: activeList,
        });
      } catch (err: unknown) {
        if (!isMounted) return;
        const isAbort = err instanceof Error && err.name === 'AbortError';
        const errorMsg = isAbort
          ? 'Request timed out while loading career paths. Please check your API connection and retry.'
          : err instanceof Error
            ? err.message
            : 'Failed to connect to Career Switch Assistant API.';
        setLoadError(errorMsg);
      } finally {
        clearTimeout(timeoutId);
        if (isMounted) {
          setLoadingPaths(false);
        }
      }
    }

    void loadPaths();

    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [reloadTrigger]);

  const handleRetryPaths = () => {
    setLoadingPaths(true);
    setLoadError(null);
    setReloadTrigger((prev) => prev + 1);
  };

  const activePath = careerPaths.find((path) => path.id === drawerPathId) ?? null;
  const matchingActiveRoadmap = activeRoadmaps.find(
    (roadmap) => roadmap.targetRole.toLowerCase() === activePath?.title.toLowerCase(),
  );
  const runningGeneration = isGeneratingRoadmap(generation) ? generation : null;
  const generatingPath = pendingPath
    ? { id: pendingPath.id, title: pendingPath.title }
    : runningGeneration
      ? { id: runningGeneration.pathId, title: runningGeneration.targetRole }
      : null;
  const isPathGenerating = (path: CareerPathOption) => generatingPath?.id === path.id;

  const handleSelectAsTarget = async (path: CareerPathOption) => {
    if (requestInFlight.current || generatingPath) return;
    requestInFlight.current = true;
    setPendingPath(path);
    setSubmitError(null);

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const res = await fetch(`${apiUrl}/api/v1/career-paths/select`, {
        method: 'POST',
        headers: getAuthHeaders(session?.user.id, session?.user.apiToken),
        body: JSON.stringify({
          pathId: path.id,
          title: path.title,
          bridgeSkills: path.bridgeSkills,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        const msg = errJson.message || `Roadmap generation failed (${res.status})`;
        throw new Error(msg);
      }

      const createdData = await res.json();

      if (typeof window !== 'undefined') {
        try {
          const stored = sessionStorage.getItem('csa_career_profile');
          const profile = stored ? JSON.parse(stored) : {};
          profile.targetRole = path.title;
          sessionStorage.setItem('csa_career_profile', JSON.stringify(profile));
        } catch {
          // Ignore fallback
        }
      }

      invalidateClientCache('dashboard');
      invalidateClientCache('explore:paths');
      invalidateClientCache('track:');

      if (mounted.current) {
        router.push(createdData?.id ? `/track?roadmapId=${encodeURIComponent(createdData.id)}` : '/track');
      }
    } catch (err: unknown) {
      if (mounted.current) {
        setSubmitError({
          pathId: path.id,
          message: err instanceof Error ? err.message : 'Failed to generate roadmap.',
        });
      }
    } finally {
      requestInFlight.current = false;
      if (mounted.current) {
        setPendingPath(null);
        refresh();
      }
    }
  };

  return (
    <InternalPageLayout
      fullHeight={!isMobile}
      badge="INTERACTIVE CAREER CONSTELLATION"
      badgeIcon={<Compass size={12} />}
      badgeSecondaryText={
        careerPaths.length > 0
          ? `${careerPaths.length} Trajectories Mapped to Your Baseline`
          : 'Calibrating Trajectories'
      }
      title="Explore Career Paths"
      description="Select a career path to see its readiness match, skills to build, and roadmap."
      current="explore"
    >
      {isMobile ? (
        <ExplorePathsMobileView
          careerPaths={careerPaths}
          activeRoadmaps={activeRoadmaps}
          loadingPaths={loadingPaths}
          loadError={loadError}
          generatingRole={generatingPath?.title}
          isPathGenerating={isPathGenerating}
          onOpenDetails={(path) => setDrawerPathId(path.id)}
          onRetryPaths={handleRetryPaths}
          onSelectAsTarget={(path) => {
            setDrawerPathId(path.id);
            void handleSelectAsTarget(path);
          }}
          onOpenTrack={(roadmapId) => router.push(`/track?roadmapId=${encodeURIComponent(roadmapId)}`)}
        />
      ) : (
        <>
          {/* Keyframe animations for micro-movements */}
      <style>{`
        @keyframes bubbleDrift1 {
          0%, 100% {
            transform: translate(var(--bx), var(--by)) translate(-50%, -50%) translateY(0px) translateX(0px);
          }
          50% {
            transform: translate(var(--bx), var(--by)) translate(-50%, -50%) translateY(-5px) translateX(3px);
          }
        }
        @keyframes bubbleDrift2 {
          0%, 100% {
            transform: translate(var(--bx), var(--by)) translate(-50%, -50%) translateY(0px) translateX(0px);
          }
          50% {
            transform: translate(var(--bx), var(--by)) translate(-50%, -50%) translateY(4px) translateX(-3px);
          }
        }
        @keyframes bubbleDrift3 {
          0%, 100% {
            transform: translate(var(--bx), var(--by)) translate(-50%, -50%) translateY(0px) translateX(0px);
          }
          50% {
            transform: translate(var(--bx), var(--by)) translate(-50%, -50%) translateY(-4px) translateX(-3px);
          }
        }
        @keyframes bubbleDrift4 {
          0%, 100% {
            transform: translate(var(--bx), var(--by)) translate(-50%, -50%) translateY(0px) translateX(0px);
          }
          50% {
            transform: translate(var(--bx), var(--by)) translate(-50%, -50%) translateY(4px) translateX(3px);
          }
        }
        @keyframes hubPulseGlow {
          0%, 100% {
            box-shadow: 0 0 25px rgba(152, 164, 247, 0.3), inset 0 1px 3px rgba(255, 255, 255, 0.25);
            transform: scale(1);
          }
          50% {
            box-shadow: 0 0 40px rgba(152, 164, 247, 0.5), 0 0 18px rgba(91, 99, 211, 0.35), inset 0 1px 3px rgba(255, 255, 255, 0.35);
            transform: scale(1.02);
          }
        }
        @keyframes radarSpin {
          0% {
            transform: rotate(0deg);
          }
          100% {
            transform: rotate(360deg);
          }
        }
      `}</style>

      {/* FULL-SCREEN BUBBLE CONSTELLATION CANVAS (Zero Scroll, Strict Viewport Fit) */}
      <div
        style={{
          flex: 1,
          width: '100%',
          minHeight: 0,
          height: '100%',
          background: 'var(--color-carbon-surface, #151621)',
          border: '1px solid var(--color-gunmetal, #1f2433)',
          boxShadow:
            'var(--shadow-subtle, rgba(255, 255, 255, 0.25) 0px 1px 3px 0px inset)',
          borderRadius: 16,
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          userSelect: 'none',
        }}
      >
        {/* Starry Ambient Background & Concentric Orbit Guides */}
        <svg
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
          }}
        >
          <defs>
            <pattern
              id="celestialDots"
              width="36"
              height="36"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="18" cy="18" r="1.1" fill="rgba(152, 164, 247, 0.1)" />
            </pattern>

            <radialGradient id="hubCosmicGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(152, 164, 247, 0.25)" />
              <stop offset="50%" stopColor="rgba(91, 99, 211, 0.12)" />
              <stop offset="100%" stopColor="rgba(21, 22, 33, 0)" />
            </radialGradient>

            <linearGradient id="activeLineBeam" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#98a4f7" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#5b63d3" stopOpacity="0.3" />
            </linearGradient>
          </defs>

          {/* Dot Matrix Background */}
          <rect width="100%" height="100%" fill="url(#celestialDots)" />

          {/* Elliptical Cosmic Orbit Rings (Tailored to Landscape Viewports) */}
          <ellipse
            cx="50%"
            cy="50%"
            rx="150"
            ry="95"
            fill="none"
            stroke="rgba(255,255,255,0.04)"
            strokeDasharray="4 6"
          />
          <ellipse
            cx="50%"
            cy="50%"
            rx="230"
            ry="145"
            fill="none"
            stroke="rgba(255,255,255,0.05)"
            strokeDasharray="5 7"
          />
          <ellipse
            cx="50%"
            cy="50%"
            rx="300"
            ry="185"
            fill="none"
            stroke="rgba(255,255,255,0.03)"
            strokeDasharray="4 8"
          />

          {/* Central Halo Glow */}
          <circle cx="50%" cy="50%" r="180" fill="url(#hubCosmicGlow)" />

          {/* Connecting Beams to Bubbles */}
          {careerPaths.map((path) => {
            const isActive = drawerPathId === path.id || hoveredBubbleId === path.id;

            return (
              <line
                key={path.id}
                x1="50%"
                y1="50%"
                x2={`calc(50% + ${path.x}px)`}
                y2={`calc(50% + ${path.y}px)`}
                stroke={isActive ? 'url(#activeLineBeam)' : 'rgba(147, 157, 184, 0.15)'}
                strokeWidth={isActive ? 2 : 1}
                strokeDasharray={isActive ? 'none' : '3 4'}
                style={{
                  transition: 'stroke 0.22s ease, stroke-width 0.22s ease',
                }}
              />
            );
          })}
        </svg>

        {/* LOADING STATE: Cosmic Telemetry Radar Scanner */}
        {loadingPaths && (
          <div
            style={{
              position: 'relative',
              zIndex: 30,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 16,
              textAlign: 'center',
              padding: 24,
            }}
          >
            <div
              style={{
                position: 'relative',
                width: 86,
                height: 86,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '50%',
                  border: '2px solid rgba(152, 164, 247, 0.25)',
                  borderTopColor: '#98a4f7',
                  animation: 'radarSpin 1.4s cubic-bezier(0.5, 0, 0.5, 1) infinite',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  inset: 12,
                  borderRadius: '50%',
                  border: '1.5px dashed rgba(91, 99, 211, 0.45)',
                  animation: 'radarSpin 3s linear infinite reverse',
                }}
              />
              <Compass
                size={30}
                style={{
                  color: '#98a4f7',
                  animation: 'hubPulseGlow 2.5s ease-in-out infinite',
                }}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span style={{ fontSize: '0.98rem', fontWeight: 600, color: '#ffffff' }}>
                Analyzing verified baseline &amp; calibrating transition vectors...
              </span>
              <span
                style={{
                  fontSize: '0.78rem',
                  color: 'var(--color-muted-steel, #646e87)',
                }}
              >
                Synthesizing real-time market demand and role competency gaps
              </span>
            </div>
          </div>
        )}

        {/* ERROR STATE: Transparent error card with real message (NO fallback!) */}
        {loadError && !loadingPaths && (
          <div
            style={{
              position: 'relative',
              zIndex: 30,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 16,
              textAlign: 'center',
              maxWidth: 480,
              padding: '28px 32px',
              background: 'rgba(21, 22, 33, 0.95)',
              border: '1.5px solid rgba(239, 68, 68, 0.45)',
              borderRadius: 16,
              boxShadow:
                '0 20px 50px rgba(0, 0, 0, 0.8), 0 0 20px rgba(239, 68, 68, 0.2)',
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: '50%',
                background: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid rgba(239, 68, 68, 0.4)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#F87171',
              }}
            >
              <AlertTriangle size={24} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: '1.05rem', fontWeight: 600, color: '#ffffff' }}>
                Trajectory Calibration Unavailable
              </span>
              <span
                style={{
                  fontSize: '0.8rem',
                  color: '#FCA5A5',
                  lineHeight: 1.5,
                  wordBreak: 'break-word',
                }}
              >
                {loadError}
              </span>
            </div>
            <button
              type="button"
              onClick={handleRetryPaths}
              style={{
                background:
                  'linear-gradient(353deg, rgb(91, 99, 211) 17.51%, rgb(124, 135, 247) 183.08%)',
                color: '#ffffff',
                border: 'none',
                borderRadius: 9999,
                padding: '9px 24px',
                fontSize: '0.84rem',
                fontWeight: 500,
                cursor: 'pointer',
                boxShadow: '0 0 14px rgba(91, 99, 211, 0.35)',
              }}
            >
              Retry Calibration
            </button>
          </div>
        )}

        {/* Central Baseline Hub (Rendered when paths are loaded) */}
        {!loadingPaths && !loadError && (
          <div
            style={{
              position: 'relative',
              zIndex: 10,
              width: 126,
              height: 126,
              borderRadius: '50%',
              background:
                'radial-gradient(circle at 35% 35%, #1f2433 0%, #0f101a 100%)',
              border: '2px solid var(--color-periwinkle-glow, #98a4f7)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              padding: 10,
              boxSizing: 'border-box',
              cursor: 'default',
              animation: 'hubPulseGlow 4.5s ease-in-out infinite',
            }}
          >
            <div
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: '#86EFAC',
                boxShadow: '0 0 8px #86EFAC',
                marginBottom: 3,
              }}
            />
            <span
              style={{
                fontSize: '0.64rem',
                fontWeight: 600,
                color: 'var(--color-periwinkle-glow, #98a4f7)',
                letterSpacing: '0.05em',
                textTransform: 'uppercase',
              }}
            >
              Explore Paths
            </span>
            <span
              style={{
                fontSize: '0.8rem',
                fontWeight: 600,
                color: '#ffffff',
                lineHeight: 1.2,
                marginTop: 2,
              }}
            >
              Technical Baseline
            </span>
            <span
              style={{
                fontSize: '0.64rem',
                color: 'var(--color-muted-steel, #646e87)',
                marginTop: 2,
              }}
            >
              {careerPaths.length} Paths Calibrated
            </span>
          </div>
        )}

        {/* Radiating Interactive Career Bubbles */}
        {!loadingPaths &&
          !loadError &&
          careerPaths.map((path, index) => {
            const isDrawerActive = drawerPathId === path.id;
            const isBubbleHovered = hoveredBubbleId === path.id;
            const isSelected = isPathGenerating(path);

            const matching = activeRoadmaps.find(
              (r) => r.targetRole.toLowerCase() === path.title.toLowerCase(),
            );
            const isActiveTrajectory = Boolean(matching);

            const animationName = `bubbleDrift${(index % 4) + 1}`;
            const animationDuration = `${5.2 + (index % 4) * 0.5}s`;
            const animationDelay = `${(index * 0.35).toFixed(1)}s`;

            return (
              <button
                key={path.id}
                type="button"
                aria-haspopup="dialog"
                onMouseEnter={() => setHoveredBubbleId(path.id)}
                onMouseLeave={() => setHoveredBubbleId(null)}
                onClick={() => setDrawerPathId(path.id)}
                style={
                  {
                    '--bx': `${path.x}px`,
                    '--by': `${path.y}px`,
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    zIndex: isDrawerActive ? 30 : isBubbleHovered ? 25 : 15,
                    padding: '7px 14px',
                    borderRadius: 9999,
                    background:
                      isDrawerActive || isSelected
                        ? 'linear-gradient(135deg, rgba(91, 99, 211, 0.45) 0%, rgba(21, 22, 33, 0.95) 100%)'
                        : isBubbleHovered
                          ? 'rgba(31, 36, 51, 0.95)'
                          : 'rgba(21, 22, 33, 0.88)',
                    border:
                      isDrawerActive || isSelected
                        ? '2px solid var(--color-periwinkle-glow, #98a4f7)'
                        : isActiveTrajectory
                          ? '1.5px solid rgba(74, 222, 128, 0.5)'
                          : isBubbleHovered
                            ? '1.5px solid var(--color-frost, #c9d3ee)'
                            : '1px solid var(--color-gunmetal, #1f2433)',
                    boxShadow:
                      isDrawerActive || isSelected
                        ? '0 0 20px rgba(152, 164, 247, 0.45), inset 0 1px 3px rgba(255, 255, 255, 0.25)'
                        : isActiveTrajectory
                          ? '0 0 14px rgba(74, 222, 128, 0.25)'
                          : isBubbleHovered
                            ? '0 0 12px rgba(152, 164, 247, 0.25)'
                            : 'none',
                    color:
                      isDrawerActive || isSelected
                        ? '#ffffff'
                        : 'var(--color-frost, #c9d3ee)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    animation: `${animationName} ${animationDuration} ease-in-out infinite alternate`,
                    animationDelay,
                    animationPlayState:
                      isBubbleHovered || isDrawerActive ? 'paused' : 'running',
                    transform:
                      isBubbleHovered || isDrawerActive
                        ? `translate(${path.x}px, ${path.y}px) translate(-50%, -50%) scale(1.06)`
                        : undefined,
                    transition:
                      'transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1), background 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease',
                  } as React.CSSProperties
                }
              >
                <span
                  style={{
                    color:
                      isDrawerActive || isSelected
                        ? 'var(--color-periwinkle-glow, #98a4f7)'
                        : isActiveTrajectory
                          ? '#4ADE80'
                          : 'var(--color-muted-steel, #646e87)',
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  {path.icon}
                </span>

                <span style={{ fontSize: '0.8rem', fontWeight: 500 }}>
                  {path.title}
                </span>

                <span
                  style={{
                    fontSize: '0.67rem',
                    fontWeight: 600,
                    padding: '2px 6px',
                    borderRadius: 9999,
                    background: isActiveTrajectory
                      ? 'rgba(34, 197, 94, 0.25)'
                      : isDrawerActive || isSelected
                        ? 'rgba(134, 239, 172, 0.22)'
                        : 'rgba(255, 255, 255, 0.06)',
                    color: isActiveTrajectory
                      ? '#4ADE80'
                      : isDrawerActive || isSelected
                        ? '#86EFAC'
                        : 'var(--color-muted-steel, #646e87)',
                    border: isActiveTrajectory
                      ? '1px solid rgba(74, 222, 128, 0.4)'
                      : 'none',
                  }}
                >
                  {isSelected
                    ? 'Generating...'
                    : isActiveTrajectory
                      ? `Active • ${matching?.progressPercent}%`
                      : `${path.matchScore}%`}
                </span>
              </button>
            );
          })}

      </div>
        </>
      )}
      <ExplorePathDrawer
        path={activePath}
        roadmap={matchingActiveRoadmap}
        generatingRole={generatingPath?.title}
        isGenerating={activePath ? isPathGenerating(activePath) : false}
        error={submitError?.pathId === activePath?.id ? submitError?.message : undefined}
        onClose={() => setDrawerPathId(null)}
        onGenerate={(path) => void handleSelectAsTarget(path)}
      />
    </InternalPageLayout>
  );
}

export default ExplorePathsPage;
