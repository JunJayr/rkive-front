'use client';

import QueueTabs from '@/components/common/faculty/QueueTabs';
import { Suspense } from 'react';
import { redirect, useSearchParams } from 'next/navigation';
import PanelSidebar from '@/components/common/panel/Sidebar';
import { academicQueues, useReviewCounts } from '@/components/common/panel/ReviewCounts';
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
      <QueueTabs active={queue} categories={academicQueues.map(([key, label]) => ({
        key, label, href: `/faculty/academic-requests?queue=${key}`, count: counts?.[key],
      }))} />
      {queue === 'nominations' ? <NominationReviewQueue />
          : <DefenseReviews key={queue} stage={queue} label={label} />}
    </div>
  );
}

export default function PanelReviewsPage() {
  return (
    <DashboardShell sidebar={<PanelSidebar />} notificationsHref="/faculty/notifications" dashboardHref="/faculty/dashboard">
      <DashboardHeader title="Academic Requests" subtitle="Respond to panel invitations and review defense requests." />

      <Suspense fallback={<p>Loading academic requests.</p>}><ReviewQueues /></Suspense>
    </DashboardShell>
  );
}
