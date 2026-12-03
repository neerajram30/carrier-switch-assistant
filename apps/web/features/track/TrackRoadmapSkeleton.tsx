'use client';

import React from 'react';
import { Skeleton } from '@/components/ui/Skeleton';

export function TrackRoadmapSkeleton() {
  return (
    <div
      className="w-full flex flex-col gap-6"
      role="status"
      aria-busy="true"
      aria-label="Loading roadmap progress"
    >
      {/* Unified Executive Overview & Macro Progress Deck (matches TrackRoadmapPage) */}
      <div className="w-full rounded-2xl bg-[#151621] border border-[#1f2433] p-[clamp(14px,3vw,28px)] flex flex-col gap-5">
        {/* Multi-Roadmap Switcher Bar */}
        <div className="flex flex-col gap-2.5 pb-4 border-b border-[#1f2433] w-full">
          <Skeleton className="h-3 w-32" />
          <div className="flex items-center gap-2 overflow-x-hidden">
            <Skeleton variant="pill" className="h-8 w-44 shrink-0" />
            <Skeleton variant="pill" className="h-8 w-48 shrink-0" />
            <Skeleton variant="pill" className="h-8 w-40 shrink-0" />
          </div>
        </div>

        {/* Trajectory Header & Expand/Collapse Action Buttons */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Skeleton className="w-11 h-11 rounded-xl shrink-0" />
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-3 w-36" />
              <Skeleton className="h-6 w-56 max-w-full" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-24 rounded-full" />
            <Skeleton className="h-8 w-24 rounded-full" />
          </div>
        </div>

        {/* Macro Progress Bar */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-4 w-24" />
          </div>
          <Skeleton variant="pill" className="h-2.5 w-full" />
        </div>

        {/* 4-Card Summary Stat Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-[#1f2433]">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="p-[10px_14px] rounded-lg bg-[#0f101a] border border-[#1f2433] flex flex-col gap-1.5"
            >
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-6 w-28" />
            </div>
          ))}
        </div>
      </div>

      {/* Sprints Filter & Navigation Bar */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <Skeleton variant="pill" className="h-8 w-28" />
          <Skeleton variant="pill" className="h-8 w-28" />
          <Skeleton variant="pill" className="h-8 w-28" />
        </div>
        <Skeleton className="h-3.5 w-64 max-w-full" />
      </div>

      {/* Sprint Accordion List */}
      <div className="flex flex-col gap-[18px]">
        {/* First Sprint Card (Expanded state matching default firstActive expanded) */}
        <div className="rounded-[14px] bg-[#151621] border border-[#1f2433] overflow-hidden">
          <div className="p-[18px_22px] flex items-center justify-between flex-wrap gap-3.5">
            <div className="flex items-center gap-3.5 flex-1 min-w-[240px]">
              <Skeleton className="w-5 h-5 rounded shrink-0" />
              <div className="flex flex-col gap-2 flex-1">
                <div className="flex items-center gap-2">
                  <Skeleton variant="pill" className="h-5 w-20" />
                  <Skeleton variant="pill" className="h-5 w-24" />
                  <Skeleton className="h-3.5 w-14" />
                </div>
                <Skeleton className="h-5 w-2/3 max-w-full" />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="w-5 h-5 rounded" />
            </div>
          </div>

          <div className="p-4 sm:p-5 border-t border-[#1f2433] flex flex-col gap-2.5 bg-[#0f101a]/30">
            {[1, 2].map((taskIdx) => (
              <div
                key={taskIdx}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0f101a] border border-[#1f2433]"
              >
                <div className="flex items-center gap-3 flex-1">
                  <Skeleton className="w-4 h-4 rounded shrink-0" />
                  <div className="flex flex-col gap-1.5 flex-1">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
                <Skeleton className="h-4 w-12 shrink-0" />
              </div>
            ))}
          </div>
        </div>

        {/* Collapsed Sprint Cards */}
        {[2, 3].map((idx) => (
          <div
            key={idx}
            className="rounded-[14px] bg-[#151621] border border-[#1f2433] p-[18px_22px] flex items-center justify-between flex-wrap gap-3.5"
          >
            <div className="flex items-center gap-3.5 flex-1 min-w-[240px]">
              <Skeleton className="w-5 h-5 rounded shrink-0" />
              <div className="flex flex-col gap-2 flex-1">
                <div className="flex items-center gap-2">
                  <Skeleton variant="pill" className="h-5 w-20" />
                  <Skeleton variant="pill" className="h-5 w-24" />
                  <Skeleton className="h-3.5 w-14" />
                </div>
                <Skeleton className="h-5 w-1/2 max-w-full" />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="w-5 h-5 rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default TrackRoadmapSkeleton;
