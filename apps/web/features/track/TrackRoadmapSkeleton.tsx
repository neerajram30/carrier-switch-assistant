'use client';

import React from 'react';
import { Skeleton } from '@/components/ui/Skeleton';

export function TrackRoadmapSkeleton() {
  return (
    <div className="w-full flex flex-col gap-6" aria-label="Loading roadmap progress...">
      {/* Top Active Roadmaps Switcher Skeleton */}
      <div className="flex items-center gap-2 overflow-x-hidden pb-1">
        <Skeleton variant="pill" className="h-8 w-24 shrink-0" />
        <Skeleton variant="pill" className="h-8 w-44 shrink-0" />
        <Skeleton variant="pill" className="h-8 w-36 shrink-0" />
        <Skeleton variant="pill" className="h-8 w-40 shrink-0" />
      </div>

      {/* Macro Overview & Progress Deck Skeleton */}
      <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Origin & Target Horizon Card */}
        <div className="lg:col-span-7 p-5 rounded-2xl bg-[#151621] border border-[#1f2433] flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <Skeleton className="h-5 w-40" />
            <Skeleton variant="pill" className="h-6 w-24" />
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <Skeleton className="h-16 flex-1 rounded-xl" />
            <Skeleton className="h-8 w-8 rounded-full shrink-0 hidden sm:block" />
            <Skeleton className="h-16 flex-1 rounded-xl" />
          </div>
          <div className="flex items-center gap-2 pt-2 border-t border-[#1f2433]">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>

        {/* Right: Circular Gauge & Metric Card */}
        <div className="lg:col-span-5 p-5 rounded-2xl bg-[#151621] border border-[#1f2433] flex items-center gap-5">
          <Skeleton variant="circle" className="w-20 h-20 shrink-0" />
          <div className="flex flex-col gap-2.5 flex-1">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-5/6" />
          </div>
        </div>
      </div>

      {/* Filter Tabs Skeleton */}
      <div className="flex items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-2">
          <Skeleton variant="pill" className="h-7 w-16" />
          <Skeleton variant="pill" className="h-7 w-24" />
          <Skeleton variant="pill" className="h-7 w-24" />
        </div>
        <Skeleton className="h-4 w-28" />
      </div>

      {/* Milestone Cards Skeleton */}
      <div className="flex flex-col gap-4">
        {[1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="p-5 rounded-2xl bg-[#151621] border border-[#1f2433] flex flex-col gap-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 flex-1">
                <Skeleton variant="circle" className="w-8 h-8 shrink-0" />
                <div className="flex flex-col gap-1.5 flex-1">
                  <Skeleton className="h-5 w-1/3" />
                  <Skeleton className="h-3.5 w-1/2" />
                </div>
              </div>
              <Skeleton variant="pill" className="h-6 w-20 shrink-0" />
            </div>

            {/* Simulated task list inside milestone */}
            <div className="flex flex-col gap-2 pt-2 border-t border-[#1f2433]/70">
              <div className="flex items-center gap-3 p-2.5 rounded-lg bg-[#0f101a] border border-[#1f2433]/50">
                <Skeleton className="w-4 h-4 rounded" />
                <Skeleton className="h-4 flex-1" />
                <Skeleton className="h-4 w-16" />
              </div>
              <div className="flex items-center gap-3 p-2.5 rounded-lg bg-[#0f101a] border border-[#1f2433]/50">
                <Skeleton className="w-4 h-4 rounded" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-14" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default TrackRoadmapSkeleton;
