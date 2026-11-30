import { ReviewPageSkeleton } from '@/features/onboarding/components/ReviewPageSkeleton';

export default function DashboardExperienceLoading() {
  return (
    <div className="w-full p-4 sm:p-6 md:p-8">
      <ReviewPageSkeleton />
    </div>
  );
}
