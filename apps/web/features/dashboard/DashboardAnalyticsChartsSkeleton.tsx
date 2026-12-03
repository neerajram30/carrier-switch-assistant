'use client';

import React from 'react';
import { Skeleton } from '@/components/ui/Skeleton';

export function DashboardAnalyticsChartsSkeleton() {
  return (
    <div
      className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-5 w-full"
      role="status"
      aria-busy="true"
      aria-label="Loading analytics charts"
    >
      {/* Left Chart Card: Weekly Learning Velocity */}
      <div className="rounded-2xl bg-[#151621] border border-[#1f2433] p-[22px_24px] flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Skeleton className="w-[18px] h-[18px] rounded" />
            <Skeleton className="h-5 w-44" />
          </div>
          <Skeleton className="h-3.5 w-24" />
        </div>
        <Skeleton className="h-3.5 w-72 max-w-full" />

        {/* Bar chart plot area (210px height matching Chart) */}
        <div className="mt-2 h-[210px] w-full rounded-lg bg-[#0f101a]/50 border border-[#1f2433]/60 p-4 flex items-end justify-between gap-3">
          <Skeleton className="flex-1 h-[35%] rounded-t" />
          <Skeleton className="flex-1 h-[62%] rounded-t" />
          <Skeleton className="flex-1 h-[48%] rounded-t" />
          <Skeleton className="flex-1 h-[82%] rounded-t" />
          <Skeleton className="flex-1 h-[54%] rounded-t" />
          <Skeleton className="flex-1 h-[68%] rounded-t" />
          <Skeleton className="flex-1 h-[40%] rounded-t" />
        </div>
      </div>

      {/* Right Chart Card: Role Transition Trajectory */}
      <div className="rounded-2xl bg-[#151621] border border-[#1f2433] p-[22px_24px] flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Skeleton className="w-[18px] h-[18px] rounded" />
            <Skeleton className="h-5 w-44" />
          </div>
          <Skeleton className="h-3.5 w-28" />
        </div>
        <Skeleton className="h-3.5 w-80 max-w-full" />

        {/* Area chart plot area (210px height matching Chart) */}
        <div className="mt-2 h-[210px] w-full rounded-lg bg-[#0f101a]/50 border border-[#1f2433]/60 p-4 flex flex-col justify-between">
          <div className="w-full h-px bg-[#1f2433]/60" />
          <div className="w-full h-px bg-[#1f2433]/60" />
          <div className="w-full h-px bg-[#1f2433]/60" />
          <Skeleton className="h-24 w-full rounded-lg opacity-60" />
        </div>
      </div>
    </div>
  );
}
