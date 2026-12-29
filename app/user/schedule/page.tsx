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
    () => applications.flatMap((app) => (app.schedule?.published ? [app.schedule] : [])),
    [applications],
  );

  return (
    <Layout>
      <DashboardShell sidebar={<Sidebar />} notificationsHref="/user/notifications" dashboardHref="/user" maxWidth="max-w-[1440px]">
        <Link href="/user/defense-application" className="rk-link mb-4 inline-flex items-center gap-1.5 !text-xs">
          <ArrowLeft size={13} aria-hidden /> Defense applications
        </Link>
        <DashboardHeader
          title="Defense Calendar"
          subtitle="Approved defense schedules for your research group."
        />
        {isLoading ? (
          <ActionSpinner label="Loading schedules" />
        ) : isError ? (
          <Notice tone="error" title="Schedules could not be loaded." message={workflowErrorText(error)} onRetry={() => void refetch()} />
        ) : (
          <ScheduleCalendar schedules={schedules} applicationHref={id => `/user/defense-application/${applications.find(a => a.application_id === id)?.stage ?? ''}`} />
        )}
      </DashboardShell>
    </Layout>
  );
}
