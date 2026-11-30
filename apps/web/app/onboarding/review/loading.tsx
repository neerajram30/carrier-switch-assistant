import { ReviewPageSkeleton } from '@/features/onboarding/components/ReviewPageSkeleton';

export default function ReviewLoading() {
  return (
    <div className="w-full max-w-[1360px] mx-auto p-4 sm:p-6 md:p-8">
      <ReviewPageSkeleton />
    </div>
  );
}
