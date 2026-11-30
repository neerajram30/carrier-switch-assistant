'use client';

import React from 'react';
import { Skeleton } from '@/components/ui/Skeleton';

export function ReviewPageSkeleton() {
  return (
    <div className="w-full flex flex-col gap-6" aria-label="Loading career data...">
      {/* Header Skeleton */}
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#1f2433]">
        <div className="flex flex-col gap-2 flex-1">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <Skeleton variant="pill" className="h-8 w-48 shrink-0" />
      </div>

      {/* Trajectory Strength Gauge Skeleton */}
      <div className="p-4 rounded-2xl bg-[#151621] border border-[#1f2433] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Skeleton variant="circle" className="w-14 h-14 shrink-0" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-3.5 w-60 max-w-full" />
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Skeleton variant="pill" className="h-6 w-24" />
          <Skeleton variant="pill" className="h-6 w-32" />
          <Skeleton variant="pill" className="h-6 w-28" />
        </div>
      </div>

      {/* 2-Column Document Layout Skeleton */}
      <div className="w-full grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Column */}
        <div className="xl:col-span-7 flex flex-col gap-4">
          {/* Section 01: Core Role & Experience */}
          <div className="p-5 rounded-2xl bg-[#151621] border border-[#1f2433] flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <Skeleton variant="circle" className="w-4 h-4" />
              <Skeleton className="h-5 w-48" />
            </div>
            <div className="flex flex-col gap-3">
              <Skeleton className="h-10 w-full rounded-xl" />
              <Skeleton className="h-10 w-full rounded-xl" />
              <Skeleton className="h-10 w-full rounded-xl" />
              <Skeleton className="h-20 w-full rounded-xl" />
            </div>
          </div>

          {/* Section 02: Skills Matrix */}
          <div className="p-5 rounded-2xl bg-[#151621] border border-[#1f2433] flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Skeleton variant="circle" className="w-4 h-4" />
                <Skeleton className="h-5 w-40" />
              </div>
              <Skeleton className="h-3.5 w-32" />
            </div>
            <div className="flex flex-wrap gap-2 p-3 rounded-xl bg-[#0f101a] border border-[#1f2433] min-h-[52px]">
              <Skeleton variant="pill" className="h-6 w-20" />
              <Skeleton variant="pill" className="h-6 w-24" />
              <Skeleton variant="pill" className="h-6 w-16" />
              <Skeleton variant="pill" className="h-6 w-28" />
              <Skeleton variant="pill" className="h-6 w-20" />
            </div>
            <Skeleton className="h-9 w-full rounded-xl" />
          </div>
        </div>

        {/* Right Column */}
        <div className="xl:col-span-5 flex flex-col gap-4">
          {/* Section 03: Work Experience */}
          <div className="p-5 rounded-2xl bg-[#151621] border border-[#1f2433] flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Skeleton variant="circle" className="w-4 h-4" />
                <Skeleton className="h-5 w-36" />
              </div>
              <Skeleton variant="pill" className="h-6 w-24" />
            </div>
            <Skeleton className="h-16 w-full rounded-xl" />
          </div>

          {/* Section 04: Projects */}
          <div className="p-5 rounded-2xl bg-[#151621] border border-[#1f2433] flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Skeleton variant="circle" className="w-4 h-4" />
                <Skeleton className="h-5 w-28" />
              </div>
              <Skeleton variant="pill" className="h-6 w-20" />
            </div>
            <Skeleton className="h-16 w-full rounded-xl" />
          </div>

          {/* Section 05: Education */}
          <div className="p-5 rounded-2xl bg-[#151621] border border-[#1f2433] flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Skeleton variant="circle" className="w-4 h-4" />
                <Skeleton className="h-5 w-44" />
              </div>
              <Skeleton variant="pill" className="h-6 w-24" />
            </div>
            <Skeleton className="h-14 w-full rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default ReviewPageSkeleton;
