'use client';

import { useGetReviewQueueCountsQuery } from '@/redux/features/authApiSlice';

export function useReviewCounts() {
  return useGetReviewQueueCountsQuery(undefined, {
    pollingInterval: 30000, refetchOnMountOrArgChange: true,
  }).data;
}

export function OutstandingBadge({ count }: { count?: number }) {
  if (!count) return null;
  return <span className="ml-1 inline-flex min-w-5 justify-center rounded-full bg-brandGold px-1.5 py-0.5 text-xs font-bold text-brandNavy">
    {count}<span className="sr-only"> outstanding</span>
  </span>;
}
