import { Skeleton } from '@/components/ui/Skeleton';

export function TrackRoadmapSkeleton() {
  return (
    <div
      className="grid w-full gap-4"
      role="status"
      aria-busy="true"
      aria-label="Loading roadmap progress"
    >
      <div className="grid gap-2">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-9 w-72 max-w-full" />
      </div>
      <div className="grid gap-4 rounded-xl border border-[var(--color-gunmetal)] p-4 sm:p-6">
        <Skeleton className="h-3 w-40 max-w-full" />
        <Skeleton className="h-7 w-96 max-w-full" />
        <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
          <div className="grid content-start gap-3">
            {[1, 2, 3].map((step) => (
              <Skeleton key={step} className="h-10 w-full" />
            ))}
          </div>
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
      <Skeleton className="h-4 w-64 max-w-full" />
      <Skeleton className="h-16 w-full rounded-xl" />
    </div>
  );
}

export default TrackRoadmapSkeleton;
