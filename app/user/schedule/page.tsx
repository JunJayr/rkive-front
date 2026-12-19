'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

import Sidebar from '@/components/common/Sidebar';
import { ActionSpinner, Notice } from '@/components/common/Feedback';
import ScheduleCalendar from '@/components/common/workflow/ScheduleCalendar';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import { workflowErrorText } from '@/components/common/workflow/errors';
import Layout from '@/components/utils/Layout';
import {
  useGetApplicationsQuery,
  type DefenseSchedule,
} from '@/redux/features/authApiSlice';

/**
 * Student schedule calendar. Schedules are read from the signed-in user's own
 * applications (scope=mine), so only defenses the backend allows this account
 * to view are shown.
 */
export default function StudentSchedulePage() {
  const { data: applications = [], isLoading, isError, error, refetch } = useGetApplicationsQuery({ scope: 'mine' }, { pollingInterval: 30000, refetchOnMountOrArgChange: true });

  const schedules = useMemo<DefenseSchedule[]>(
    () => applications.flatMap((app) => (app.schedule ? [app.schedule] : [])),
    [applications],
  );

  return (
    <Layout>
      <DashboardShell sidebar={<Sidebar />} notificationsHref="/user/notifications" dashboardHref="/user" maxWidth="max-w-5xl">
        <Link href="/user/defense-application" className="rk-link mb-4 inline-flex items-center gap-1.5 !text-xs">
          <ArrowLeft size={13} aria-hidden /> Defense applications
        </Link>
        <DashboardHeader
          eyebrow="Schedule"
          title="Defense Schedule Calendar"
          subtitle="Proposed and confirmed defense schedules for your research group."
        />
        {isLoading ? (
          <ActionSpinner label="Loading schedules" />
        ) : isError ? (
          <Notice tone="error" title="Schedules could not be loaded." message={workflowErrorText(error)} onRetry={() => void refetch()} />
        ) : (
          <ScheduleCalendar schedules={schedules} title="Your defense schedules" />
        )}
      </DashboardShell>
    </Layout>
  );
}
