'use client';

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Compass,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/Skeleton';
import type { ActiveRoadmapSummary, CareerPathOption } from './ExplorePathsPage';

interface ExplorePathsMobileViewProps {
  careerPaths: CareerPathOption[];
  activeRoadmaps: ActiveRoadmapSummary[];
  loadingPaths: boolean;
  loadError: string | null;
  generatingRole?: string;
  isPathGenerating: (path: CareerPathOption) => boolean;
  onOpenDetails: (path: CareerPathOption) => void;
  onRetryPaths: () => void;
  onSelectAsTarget: (path: CareerPathOption) => void;
  onOpenTrack: (roadmapId: string) => void;
}

export function ExplorePathsMobileSkeleton() {
  return (
    <div
      className="flex flex-col gap-3.5 w-full"
      role="status"
      aria-busy="true"
      aria-label="Loading career paths"
    >
      <Skeleton variant="pill" className="h-11 w-full" />
      {[1, 2, 3].map((idx) => (
        <div
          key={idx}
          className="rounded-2xl bg-[#151621] border border-[#1f2433] p-4 flex flex-col gap-3"
        >
          <Skeleton className="h-6 w-3/4" />
          <div className="flex items-center gap-2">
            <Skeleton variant="pill" className="h-5 w-28" />
            <Skeleton variant="pill" className="h-5 w-32" />
          </div>
          <div className="flex flex-col gap-1.5 pt-0.5">
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-4 w-48" />
          </div>
          <div className="flex items-center justify-between pt-1">
            <Skeleton className="h-5 w-24" />
            <Skeleton variant="pill" className="h-9 w-32" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ExplorePathsMobileView({
  careerPaths,
  activeRoadmaps,
  loadingPaths,
  loadError,
  generatingRole,
  isPathGenerating,
  onOpenDetails,
  onRetryPaths,
  onSelectAsTarget,
  onOpenTrack,
}: ExplorePathsMobileViewProps) {
  const findActiveRoadmap = (title: string) =>
    activeRoadmaps.find((roadmap) => roadmap.targetRole.toLowerCase() === title.toLowerCase());

  if (loadingPaths) {
    return <ExplorePathsMobileSkeleton />;
  }

  if (loadError) {
    return (
      <div className="w-full rounded-2xl bg-[#151621] border border-red-500/45 p-6 flex flex-col items-center text-center gap-4">
        <div className="w-12 h-12 rounded-full bg-red-500/15 border border-red-500/40 flex items-center justify-center text-red-400">
          <AlertTriangle size={24} />
        </div>
        <div className="flex flex-col gap-1.5">
          <h2 className="text-base font-semibold text-white m-0">
            Trajectory Calibration Unavailable
          </h2>
          <p className="text-xs text-red-300 leading-relaxed break-words m-0">
            {loadError}
          </p>
        </div>
        <button
          type="button"
          onClick={onRetryPaths}
          className="rounded-full px-6 py-2.5 text-sm font-medium text-white border-0 cursor-pointer"
          style={{
            background:
              'linear-gradient(353deg, rgb(91, 99, 211) 17.51%, rgb(124, 135, 247) 183.08%)',
          }}
        >
          Retry Calibration
        </button>
      </div>
    );
  }

  return (
    <div
      data-testid="explore-mobile-list"
      className="w-full flex flex-col gap-3.5 pb-4"
    >
      {/* Top Pill Bar */}
      <div className="w-full rounded-full bg-[#151621] border border-[#1f2433] px-4 py-2.5 flex items-center justify-between gap-2 box-border">
        <div className="flex items-center gap-2 min-w-0">
          <Compass
            size={15}
            className="text-[#98a4f7] shrink-0"
            aria-hidden="true"
          />
          <span className="text-xs sm:text-sm font-medium text-[#c9d3ee] truncate">
            Explore paths based on your baseline
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#98a4f7] shrink-0">
          <span
            className="w-1.5 h-1.5 rounded-full bg-[#86EFAC]"
            aria-hidden="true"
          />
          {careerPaths.length} Paths
        </span>
      </div>

      {careerPaths.map((path) => {
        const matchingRoadmap = findActiveRoadmap(path.title);
        const isThisSubmitting = isPathGenerating(path);

        return (
          <article
            key={path.id}
            data-testid={`mobile-path-card-${path.id}`}
            className="w-full rounded-2xl bg-[#151621] p-4 flex flex-col gap-3 box-border transition-colors"
            style={{
              border: matchingRoadmap
                ? '1.5px solid rgba(74, 222, 128, 0.45)'
                : '1px solid var(--color-gunmetal, #1f2433)',
              boxShadow:
                'var(--shadow-subtle, rgba(255, 255, 255, 0.08) 0px 1px 3px 0px inset)',
            }}
          >
            {/* 1. Main Title First */}
            <div className="flex items-start gap-2 min-w-0">
              <span className="text-[#98a4f7] shrink-0 mt-0.5" aria-hidden="true">
                {path.icon}
              </span>
              <h2 className="text-base sm:text-lg font-semibold text-white leading-snug m-0 break-words">
                {path.title}
              </h2>
            </div>

            {/* 2. Chips After Title */}
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="text-[11px] font-semibold uppercase tracking-wider rounded-full px-2.5 py-0.5 whitespace-nowrap"
                style={{
                  color: 'var(--color-periwinkle-glow, #98a4f7)',
                  background: 'rgba(91, 99, 211, 0.18)',
                  border: '1px solid rgba(152, 164, 247, 0.3)',
                }}
              >
                {path.category}
              </span>

              {matchingRoadmap ? (
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-semibold rounded-full px-2.5 py-0.5 whitespace-nowrap"
                  style={{
                    background: 'rgba(34, 197, 94, 0.2)',
                    border: '1px solid rgba(74, 222, 128, 0.45)',
                    color: '#4ADE80',
                  }}
                >
                  <CheckCircle2 size={11} />
                  <span>Active • {matchingRoadmap.progressPercent}%</span>
                </span>
              ) : (
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-semibold rounded-full px-2.5 py-0.5 whitespace-nowrap"
                  style={{
                    background: 'rgba(134, 239, 172, 0.14)',
                    border: '1px solid rgba(134, 239, 172, 0.3)',
                    color: '#86EFAC',
                  }}
                >
                  <CheckCircle2 size={11} />
                  <span>{path.matchScore}% Readiness Match</span>
                </span>
              )}
            </div>

            {/* 3. High-Level Details as Clean Label: Value Rows */}
            <div className="flex flex-col gap-1 text-[13px] leading-snug">
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className="text-[#939db8]">Est. Horizon:</span>
                <span className="font-semibold text-white">{path.timeline}</span>
              </div>
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className="text-[#939db8]">Market Demand:</span>
                <span className="font-semibold text-[#67E8F9]">{path.marketDemand}</span>
              </div>
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className="text-[#939db8]">Compensation Index:</span>
                <span className="font-semibold text-[#86EFAC]">{path.salaryRange}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-gunmetal)] pt-3">
              <button
                type="button"
                aria-haspopup="dialog"
                aria-label={`View details for ${path.title}`}
                onClick={() => onOpenDetails(path)}
                className="rounded-md px-2 py-2 text-sm font-medium text-indigo-200 hover:bg-white/5"
              >
                View details
              </button>
              {matchingRoadmap ? (
                <button
                  type="button"
                  onClick={() => onOpenTrack(matchingRoadmap.id)}
                  className="rounded-lg bg-emerald-500/20 px-3 py-2 text-sm font-semibold text-emerald-200 hover:bg-emerald-500/30"
                >
                  Open in Track
                </button>
              ) : (
                <button
                  type="button"
                  disabled={Boolean(generatingRole)}
                  onClick={() => onSelectAsTarget(path)}
                  aria-label={isThisSubmitting ? `Generating roadmap for ${path.title}` : `Set ${path.title} as Target`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500/25 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-500/40 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isThisSubmitting ? 'Generating...' : 'Set as Target'}
                  {!isThisSubmitting && <ArrowRight size={13} aria-hidden="true" />}
                </button>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
