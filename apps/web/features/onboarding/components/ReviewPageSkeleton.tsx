'use client';

import React from 'react';
import { Skeleton } from '@/components/ui/Skeleton';

interface ReviewPageSkeletonProps {
  hideTopHeader?: boolean;
}

export function ReviewPageSkeleton({ hideTopHeader = false }: ReviewPageSkeletonProps) {
  return (
    <div
      className="w-full flex flex-col gap-5"
      role="status"
      aria-busy="true"
      aria-label="Loading career data"
    >
      {!hideTopHeader ? (
        /* Review Onboarding Header Skeleton */
        <div className="w-full flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[#1f2433]">
          <div className="flex flex-col gap-2 flex-1">
            <Skeleton className="h-7 w-72 max-w-full" />
            <Skeleton className="h-4 w-96 max-w-full" />
          </div>
          <Skeleton className="h-9 w-60 max-w-full rounded-lg shrink-0" />
        </div>
      ) : (
        /* Profile Calibration Mode Header Bar (matches EditExperiencePage) */
        <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-4 rounded-xl bg-[#151621] border border-[#1f2433]">
          <div className="flex items-center gap-2.5 flex-wrap">
            <Skeleton variant="pill" className="h-6 w-36" />
            <Skeleton className="h-4 w-36" />
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <Skeleton variant="pill" className="h-9 w-36" />
            <Skeleton variant="pill" className="h-9 w-40" />
          </div>
        </div>
      )}

      {/* Trajectory Strength Gauge Skeleton */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-[#151621] border border-[#1f2433] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Skeleton variant="circle" className="w-[58px] h-[58px] shrink-0" />
          <div className="flex flex-col gap-1.5">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3.5 w-60 max-w-full" />
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Skeleton variant="pill" className="h-7 w-24" />
          <Skeleton variant="pill" className="h-7 w-32" />
          <Skeleton variant="pill" className="h-7 w-28" />
          <Skeleton variant="pill" className="h-7 w-28" />
        </div>
      </div>

      {/* 2-Column Document Layout Skeleton (matches ExtractedDataReviewStep) */}
      <div className="w-full grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Column: xl:col-span-7 */}
        <div className="xl:col-span-7 w-full flex flex-col gap-4">
          {/* Section 01: Current Role & Experience */}
          <div className="p-[clamp(14px,2.5vw,20px)] rounded-[14px] bg-[#151621] border border-[#1f2433] flex flex-col gap-3.5">
            <div className="flex items-center gap-2 mb-0.5">
              <Skeleton className="w-4 h-4 rounded" />
              <Skeleton className="h-5 w-48" />
            </div>
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="flex flex-col gap-1.5">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-9 w-full rounded-[10px]" />
              </div>
            ))}
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-3 w-32" />
              <Skeleton className="h-20 w-full rounded-[10px]" />
            </div>
          </div>

          {/* Section 02: Technical Skills Matrix */}
          <div className="p-[clamp(14px,2.5vw,20px)] rounded-[14px] bg-[#151621] border border-[#1f2433] flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
              <div className="flex items-center gap-2">
                <Skeleton className="w-4 h-4 rounded" />
                <Skeleton className="h-5 w-36" />
              </div>
              <Skeleton className="h-3.5 w-40" />
            </div>
            <div className="flex flex-wrap gap-1.5 p-2.5 rounded-[10px] bg-[#0f101a] border border-[#1f2433] min-h-[52px]">
              <Skeleton variant="pill" className="h-6 w-20" />
              <Skeleton variant="pill" className="h-6 w-24" />
              <Skeleton variant="pill" className="h-6 w-16" />
              <Skeleton variant="pill" className="h-6 w-28" />
              <Skeleton variant="pill" className="h-6 w-20" />
            </div>
            <div className="flex flex-col sm:flex-row gap-2 sm:items-end w-full">
              <div className="flex-1 flex flex-col gap-1.5">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-9 w-full rounded-[10px]" />
              </div>
              <Skeleton variant="pill" className="h-8 w-24 shrink-0" />
            </div>
          </div>
        </div>

        {/* Right Column: xl:col-span-5 */}
        <div className="xl:col-span-5 w-full flex flex-col gap-4">
          {/* Section 03: Work Experience */}
          <div className="p-[clamp(14px,2.5vw,20px)] rounded-[14px] bg-[#151621] border border-[#1f2433] flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Skeleton className="w-4 h-4 rounded" />
                <Skeleton className="h-5 w-36" />
              </div>
              <Skeleton className="h-4 w-24" />
            </div>
            <div className="p-3 rounded-lg bg-[#0f101a] border border-[#1f2433] flex flex-col gap-1.5">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-3 w-full mt-1" />
            </div>
          </div>

          {/* Section 04: Projects */}
          <div className="p-[clamp(14px,2.5vw,20px)] rounded-[14px] bg-[#151621] border border-[#1f2433] flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Skeleton className="w-4 h-4 rounded" />
                <Skeleton className="h-5 w-28" />
              </div>
              <Skeleton className="h-4 w-20" />
            </div>
            <div className="p-3 rounded-lg bg-[#0f101a] border border-[#1f2433] flex flex-col gap-1.5">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-full" />
            </div>
          </div>

          {/* Section 05: Education */}
          <div className="p-[clamp(14px,2.5vw,20px)] rounded-[14px] bg-[#151621] border border-[#1f2433] flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Skeleton className="w-4 h-4 rounded" />
                <Skeleton className="h-5 w-44" />
              </div>
              <Skeleton className="h-4 w-24" />
            </div>
            <div className="p-3 rounded-lg bg-[#0f101a] border border-[#1f2433] flex flex-col gap-1.5">
              <Skeleton className="h-4 w-44" />
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ReviewPageSkeleton;
