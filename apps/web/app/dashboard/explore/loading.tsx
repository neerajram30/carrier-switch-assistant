import React from 'react';
import { Skeleton } from '@/components/ui/Skeleton';

export default function DashboardExploreLoading() {
  return (
    <div className="w-full h-full min-h-[500px] flex flex-col items-center justify-center p-6 gap-6">
      <Skeleton variant="circle" className="w-24 h-24" />
      <div className="flex flex-col items-center gap-2">
        <Skeleton className="h-5 w-72" />
        <Skeleton className="h-4 w-48" />
      </div>
      <div className="flex items-center gap-3">
        <Skeleton variant="pill" className="h-8 w-28" />
        <Skeleton variant="pill" className="h-8 w-32" />
        <Skeleton variant="pill" className="h-8 w-28" />
      </div>
    </div>
  );
}
