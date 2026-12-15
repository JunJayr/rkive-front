'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

import PanelSidebar from '@/components/common/panel/Sidebar';
import { ActionSpinner, Notice } from '@/components/common/Feedback';
import ScheduleCalendar from '@/components/common/workflow/ScheduleCalendar';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import { workflowErrorText } from '@/components/common/workflow/errors';
import { useGetPanelSchedulesQuery } from '@/redux/features/authApiSlice';

/** Panelist schedule calendar from GET /panel/schedule/ (backend-scoped to
 * defenses where the signed-in panelist is assigned). */
export default function PanelSchedulePage() {
  const { data: schedules = [], isLoading, isError, error, refetch } = useGetPanelSchedulesQuery();

  return (
    <DashboardShell sidebar={<PanelSidebar />} notificationsHref="/panel#notifications" dashboardHref="/panel" maxWidth="max-w-5xl">
      <Link href="/panel" className="rk-link mb-4 inline-flex items-center gap-1.5 !text-xs">
        <ArrowLeft size={13} aria-hidden /> Panel workspace
      </Link>
      <DashboardHeader
        eyebrow="Panel schedule"
        title="Assigned Defense Schedules"
        subtitle="Proposed and confirmed defenses where you are assigned as adviser or panel member."
      />
      {isLoading ? (
        <ActionSpinner label="Loading schedule" />
      ) : isError ? (
        <Notice tone="error" title="Schedule could not be loaded." message={workflowErrorText(error)} onRetry={() => void refetch()} />
      ) : (
        <ScheduleCalendar schedules={schedules} title="Your assigned defenses" />
      )}
    </DashboardShell>
  );
}
