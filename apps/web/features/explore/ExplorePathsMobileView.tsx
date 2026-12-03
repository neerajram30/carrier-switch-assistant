'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Zap,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/Skeleton';
import type { ActiveRoadmapSummary, CareerPathOption } from './ExplorePathsPage';

interface ExplorePathsMobileViewProps {
  careerPaths: CareerPathOption[];
  activeRoadmaps: ActiveRoadmapSummary[];
  loadingPaths: boolean;
  loadError: string | null;
  selectedPathId: string | null;
  isSubmitting: boolean;
  submitError: string | null;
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
  selectedPathId,
  isSubmitting,
  submitError,
  onRetryPaths,
  onSelectAsTarget,
  onOpenTrack,
}: ExplorePathsMobileViewProps) {
  const [expandedPathId, setExpandedPathId] = useState<string | null>(null);

  useEffect(() => {
    if (!expandedPathId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExpandedPathId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expandedPathId]);

  const findActiveRoadmap = (title: string) =>
    activeRoadmaps.find(
      (r) => r.targetRole.toLowerCase() === title.toLowerCase(),
    ) || null;

  const handleToggleAccordion = (pathId: string) => {
    setExpandedPathId((prev) => (prev === pathId ? null : pathId));
  };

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

      {/* Inline Submission Error Banner when triggered from collapsed card */}
      {submitError && !expandedPathId && (
        <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs flex items-center gap-2">
          <AlertTriangle size={14} className="shrink-0" />
          <span className="flex-1">{submitError}</span>
        </div>
      )}

      {/* Accordion Career Path Cards (only one expanded at a time) */}
      {careerPaths.map((path) => {
        const isExpanded = expandedPathId === path.id;
        const matchingRoadmap = findActiveRoadmap(path.title);
        const isThisSubmitting = isSubmitting && selectedPathId === path.id;
        const panelId = `mobile-path-panel-${path.id}`;

        return (
          <article
            key={path.id}
            data-testid={`mobile-path-card-${path.id}`}
            className="w-full rounded-2xl bg-[#151621] p-4 flex flex-col gap-3 box-border transition-colors"
            style={{
              border: matchingRoadmap
                ? '1.5px solid rgba(74, 222, 128, 0.45)'
                : isExpanded
                  ? '1.5px solid rgba(152, 164, 247, 0.4)'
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

            {/* 4. Expanded Accordion Body (in-place on the same page, Reference 3 layout) */}
            {isExpanded && (
              <div
                id={panelId}
                role="region"
                aria-label={`${path.title} details`}
                data-testid={`mobile-path-expanded-${path.id}`}
                className="flex flex-col gap-4 pt-2 border-t border-[#1f2433]"
              >
                {/* Full Description */}
                <p className="text-sm text-[#c9d3ee] leading-relaxed m-0">
                  {path.description}
                </p>

                {/* Critical Competency Bridge Chips */}
                {path.bridgeSkills.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-semibold text-[#c9d3ee]">
                      Critical Competency Bridge ({path.bridgeSkills.length} skills):
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {path.bridgeSkills.map((skill) => (
                        <span
                          key={skill}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs text-[#c9d3ee]"
                          style={{
                            background: 'rgba(91, 99, 211, 0.14)',
                            border: '1px solid rgba(152, 164, 247, 0.25)',
                          }}
                        >
                          <Zap size={11} style={{ color: '#FDE047' }} />
                          <span>{skill}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Error Callout */}
                {submitError && (
                  <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs flex flex-col gap-1.5">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangle size={14} />
                      <span>Roadmap Generation Error</span>
                    </div>
                    <span>{submitError}</span>
                    <button
                      type="button"
                      onClick={() => onSelectAsTarget(path)}
                      className="self-start mt-1 px-3 py-1 rounded border border-red-500/50 text-white text-xs bg-transparent cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {/* Full-Width Primary CTA Button (Reference 3 style) */}
                {matchingRoadmap ? (
                  <button
                    type="button"
                    id="open-in-track-btn"
                    onClick={() => onOpenTrack(matchingRoadmap.id)}
                    className="w-full rounded-full py-3 px-5 text-sm font-semibold text-slate-900 border-0 cursor-pointer flex items-center justify-center gap-2 transition-opacity"
                    style={{
                      background:
                        'linear-gradient(353deg, rgb(34, 197, 94) 17.51%, rgb(74, 222, 128) 183.08%)',
                      boxShadow: '0 0 16px rgba(74, 222, 128, 0.3)',
                    }}
                  >
                    <span>
                      Open in Track View ({matchingRoadmap.progressPercent}% Complete)
                    </span>
                    <ArrowRight size={15} />
                  </button>
                ) : (
                  <button
                    type="button"
                    id="set-target-role-btn"
                    disabled={isSubmitting}
                    onClick={() => onSelectAsTarget(path)}
                    className="w-full rounded-full py-3 px-5 text-sm font-medium text-white border-0 flex items-center justify-center gap-2 transition-opacity"
                    style={{
                      background: isThisSubmitting
                        ? 'rgba(91, 99, 211, 0.5)'
                        : 'linear-gradient(353deg, rgb(91, 99, 211) 17.51%, rgb(124, 135, 247) 183.08%)',
                      cursor: isSubmitting ? 'not-allowed' : 'pointer',
                      boxShadow:
                        '0 0 16px rgba(91, 99, 211, 0.3), inset 0 1px 2px rgba(255, 255, 255, 0.25)',
                    }}
                  >
                    {isThisSubmitting ? (
                      <span>Generating 5-Sprint Roadmap...</span>
                    ) : (
                      <>
                        <span>Set as Target &amp; Update Roadmap</span>
                        <ArrowRight size={15} />
                      </>
                    )}
                  </button>
                )}

                {/* Advisory Footnote Block (Reference 3 bottom card) */}
                <div className="pt-2 border-t border-[#1f2433]">
                  <div className="rounded-xl bg-[#0f101a] border border-[#1f2433] p-3 text-xs text-[#646e87] leading-relaxed">
                    Advisory Trajectory: These are non-binding recommendations
                    based on your verified baseline. Feel free to explore other
                    options before committing to a roadmap.
                  </div>
                </div>
              </div>
            )}

            {/* 5. Accordion Footer Row */}
            <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
              <button
                type="button"
                aria-expanded={isExpanded}
                aria-controls={panelId}
                onClick={() => handleToggleAccordion(path.id)}
                aria-label={
                  isExpanded
                    ? `Show less about ${path.title}`
                    : `Read more about ${path.title}`
                }
                className="inline-flex items-center gap-1 text-xs sm:text-sm font-medium text-[#98a4f7] hover:text-white bg-transparent border-0 py-1.5 pr-2 cursor-pointer transition-colors"
              >
                <span>{isExpanded ? 'Read less' : 'Read more'}</span>
                {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>

              {!isExpanded &&
                (matchingRoadmap ? (
                  <button
                    type="button"
                    onClick={() => onOpenTrack(matchingRoadmap.id)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full py-2 px-4 text-xs font-semibold text-slate-900 border-0 cursor-pointer whitespace-nowrap"
                    style={{
                      background:
                        'linear-gradient(353deg, rgb(34, 197, 94) 17.51%, rgb(74, 222, 128) 183.08%)',
                    }}
                  >
                    <span>Open in Track</span>
                    <ArrowRight size={13} />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => onSelectAsTarget(path)}
                    aria-label={`Set ${path.title} as Target`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full py-2 px-4 text-xs font-medium text-white border-0 whitespace-nowrap"
                    style={{
                      background: isThisSubmitting
                        ? 'rgba(91, 99, 211, 0.5)'
                        : 'linear-gradient(353deg, rgb(91, 99, 211) 17.51%, rgb(124, 135, 247) 183.08%)',
                      cursor: isSubmitting ? 'not-allowed' : 'pointer',
                      boxShadow:
                        '0 0 12px rgba(91, 99, 211, 0.25), inset 0 1px 2px rgba(255, 255, 255, 0.25)',
                    }}
                  >
                    <span>
                      {isThisSubmitting ? 'Generating...' : 'Set as Target'}
                    </span>
                    {!isThisSubmitting && <ArrowRight size={13} />}
                  </button>
                ))}
            </div>
          </article>
        );
      })}
    </div>
  );
}

export default ExplorePathsMobileView;
