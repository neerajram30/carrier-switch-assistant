import { Suspense } from 'react';
import type { Metadata } from 'next';
import { TrackRoadmapPage } from '@/features/track/TrackRoadmapPage';
import { TrackRoadmapSkeleton } from '@/features/track/TrackRoadmapSkeleton';
import { InternalPageLayout } from '@/features/navigation/InternalPageLayout';
import DashboardLayout from '@/components/DashboardLayout';

export const metadata: Metadata = {
  title: 'Track Roadmap & Daily Execution | Career Switch Assistant',
  description:
    'Detailed weekly milestone sprints and daily micro-tasks calibrated against your engineering career baseline.',
};

export default function TrackRoadmapRoute() {
  return (
    <DashboardLayout>
      <Suspense
        fallback={
          <InternalPageLayout
            badge="ROADMAP EXECUTION TRACKER // DAILY SPRINT LOG"
            badgeSecondaryText="Daily Learning & Micro-Task Engine"
            title="Track Roadmap Progress"
            current="track"
            maxWidth="100%"
          >
            <TrackRoadmapSkeleton />
          </InternalPageLayout>
        }
      >
        <TrackRoadmapPage />
      </Suspense>
    </DashboardLayout>
  );
}
