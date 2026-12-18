'use client';

import Link from 'next/link';
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import PanelSidebar from '@/components/common/panel/Sidebar';
import { OutstandingBadge, useReviewCounts } from '@/components/common/panel/ReviewCounts';
import { DefenseReviews } from './ReviewTasks';
import PanelBreadcrumbs from '@/components/common/panel/PanelBreadcrumbs';
import { NominationReviewQueue } from '@/components/common/workflow/NominationReviews';
import { StudentRegistrationReviewQueue } from '@/components/common/workflow/Registrations';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';

const queues = [
  ['registrations', 'Student Registrations'], ['nominations', 'Panel Nominations'],
  ['concept', 'Concept Defense'], ['proposal', 'Proposal Defense'], ['final', 'Final Defense'],
] as const;

function ReviewQueues() {
  const counts = useReviewCounts();
  const value = useSearchParams().get('queue');
  const [queue, label] = queues.find(([key]) => key === value) ?? queues[0];
  return (
    <div className="space-y-5">
      <nav aria-label="Review queues" className="flex flex-wrap gap-1 rounded-xl border border-brandBorder bg-white p-1.5">
        {queues.map(([key, title]) => (
          <Link key={key} href={`/panel/reviews?queue=${key}`} scroll={false}
            aria-current={key === queue ? 'page' : undefined}
            className={`grow rounded-lg px-3 py-3 text-center text-sm font-semibold ${key === queue ? 'bg-brandNavy text-white' : 'text-brandNavy hover:bg-brandSurface'}`}>
            {title} <OutstandingBadge count={counts?.[key]} />
          </Link>
        ))}
      </nav>
      {queue === 'registrations' ? <StudentRegistrationReviewQueue includeApplications />
        : queue === 'nominations' ? <NominationReviewQueue />
          : <DefenseReviews key={queue} stage={queue} label={label} />}
    </div>
  );
}

export default function PanelReviewsPage() {
  return (
    <DashboardShell sidebar={<PanelSidebar />} notificationsHref="/panel/notifications" dashboardHref="/panel" maxWidth="max-w-6xl">
      <PanelBreadcrumbs items={[{ label: 'Dashboard', href: '/panel' }, { label: 'Review Queue' }]} />
      <DashboardHeader
        eyebrow="Panel / Adviser workspace"
        title="Review Queue"
        subtitle="Choose a queue to review submissions and respond to your invitations."
      />

      <Suspense fallback={<p>Loading review queues.</p>}><ReviewQueues /></Suspense>
    </DashboardShell>
  );
}
