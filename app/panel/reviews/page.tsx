'use client';

import Link from 'next/link';
import { Suspense } from 'react';
import { redirect, useSearchParams } from 'next/navigation';
import PanelSidebar from '@/components/common/panel/Sidebar';
import { OutstandingBadge, academicQueues, useReviewCounts } from '@/components/common/panel/ReviewCounts';
import { DefenseReviews } from './ReviewTasks';
import { NominationReviewQueue } from '@/components/common/workflow/NominationReviews';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';

function ReviewQueues() {
  const counts = useReviewCounts();
  const value = useSearchParams().get('queue');
  if (value === 'registrations') redirect('/faculty/registrations');
  const [queue, label] = academicQueues.find(([key]) => key === value) ?? academicQueues[0];
  return (
    <div className="space-y-5">
      <nav aria-label="Academic request categories" className="flex flex-wrap gap-1 rounded-xl border border-brandBorder bg-white p-1.5">
        {academicQueues.map(([key, title]) => (
          <Link key={key} href={`/faculty/academic-requests?queue=${key}`} scroll={false}
            aria-current={key === queue ? 'page' : undefined}
            className={`grow rounded-lg px-3 py-3 text-center text-sm font-semibold ${key === queue ? 'bg-brandNavy text-white' : 'text-brandNavy hover:bg-brandSurface'}`}>
            {title} <OutstandingBadge count={counts?.[key]} />
          </Link>
        ))}
      </nav>
      {queue === 'nominations' ? <NominationReviewQueue />
          : <DefenseReviews key={queue} stage={queue} label={label} />}
    </div>
  );
}

export default function PanelReviewsPage() {
  return (
    <DashboardShell sidebar={<PanelSidebar />} notificationsHref="/faculty/notifications" dashboardHref="/faculty/dashboard" maxWidth="max-w-6xl">
      <DashboardHeader title="Academic Requests" />

      <Suspense fallback={<p>Loading academic requests.</p>}><ReviewQueues /></Suspense>
    </DashboardShell>
  );
}
