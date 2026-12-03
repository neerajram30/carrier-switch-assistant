'use client';

import React from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import { DashboardAnalyticsChartsSkeleton } from './DashboardAnalyticsChartsSkeleton';

export function DashboardSkeleton() {
  return (
    <div
      className="w-full flex flex-col gap-4"
      role="status"
      aria-busy="true"
      aria-label="Loading dashboard overview"
    >
      {/* Hero Card: Minimal Profile Baseline + 80x80 Radial Gauge */}
      <div className="w-full rounded-2xl bg-[#151621] border border-[#1f2433] p-[20px_clamp(16px,2.5vw,26px)] flex items-center justify-between flex-wrap gap-5">
        <div className="flex-1 min-w-[280px] flex flex-col gap-2">
          <Skeleton className="h-6 w-80 max-w-full" />

          {/* Origin -> Target Horizon single-line pills */}
          <div className="flex items-center gap-2 w-full mt-1">
            <div className="flex-1 min-w-0 p-2.5 rounded-[10px] bg-[#0f101a] border border-[#1f2433] flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-2.5 w-28" />
                <Skeleton className="h-2.5 w-14" />
              </div>
              <Skeleton className="h-4 w-44 max-w-full" />
            </div>

            <Skeleton className="w-4 h-4 rounded shrink-0" />

            <div className="flex-1 min-w-0 p-2.5 rounded-[10px] bg-[#0f101a] border border-[#1f2433] flex flex-col gap-1.5">
              <Skeleton className="h-2.5 w-24" />
              <Skeleton className="h-4 w-40 max-w-full" />
            </div>
          </div>
        </div>

        {/* Graphical Radial Progress Arc Gauge Box (80x80 ring + text) */}
        <div className="flex items-center gap-4 px-[22px] py-4 rounded-[14px] bg-[#0f101a] border border-[#1f2433]">
          <Skeleton variant="circle" className="w-20 h-20 shrink-0" />
          <div className="flex flex-col gap-1.5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-36" />
            <Skeleton className="h-3 w-24 mt-0.5" />
          </div>
        </div>
      </div>

      {/* Analytics Charts Grid Skeleton */}
      <DashboardAnalyticsChartsSkeleton />

      {/* 12-Week Study Streak Matrix Card Skeleton */}
      <div className="w-full rounded-2xl bg-[#151621] border border-[#1f2433] p-[22px_24px] flex flex-col gap-3">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <Skeleton className="w-[18px] h-[18px] rounded" />
            <Skeleton className="h-5 w-60" />
          </div>
          <div className="flex items-center gap-4">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-3.5 w-24" />
          </div>
        </div>
        <Skeleton className="h-3.5 w-72 max-w-full" />
        <Skeleton className="h-[118px] w-full rounded-xl bg-[#0f101a]" />
      </div>
    </div>
  );
}

export default DashboardSkeleton;
