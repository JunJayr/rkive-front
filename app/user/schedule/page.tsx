'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { FiArrowLeft } from 'react-icons/fi';

import Footer from '@/components/common/Footer';
import Sidebar from '@/components/common/Sidebar';
import { ActionSpinner, Notice } from '@/components/common/Feedback';
import ScheduleCalendar from '@/components/common/workflow/ScheduleCalendar';
import { workflowErrorText } from '@/components/common/workflow/errors';
import Layout from '@/components/utils/Layout';
import Topbar from '@/components/common/workflow/Topbar';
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
  const { data: applications = [], isLoading, isError, error, refetch } = useGetApplicationsQuery({ scope: 'mine' });

  const schedules = useMemo<DefenseSchedule[]>(
    () => applications.flatMap((app) => (app.schedule ? [app.schedule] : [])),
    [applications],
  );

  return (
    <Layout>
      <div className="flex min-h-screen bg-[#F4F6FA]">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <main className="flex-1 px-5 pb-12 pt-24 sm:px-8 md:pt-10 lg:px-12">
            <div className="mx-auto w-full max-w-5xl space-y-6">
              <Topbar notificationsHref="/user#notifications" dashboardHref="/user" />
              <header>
                <Link href="/user/defense-application" className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-[#142F63] hover:underline">
                  <FiArrowLeft size={14} /> Defense applications
                </Link>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-600">RKIVE / Schedule</p>
                <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#142F63]">Defense Schedule Calendar</h1>
                <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-500">
                  Proposed and confirmed defense schedules for your research group.
                </p>
              </header>

              {isLoading ? (
                <ActionSpinner label="Loading schedules" />
              ) : isError ? (
                <Notice tone="error" title="Schedules could not be loaded." message={workflowErrorText(error)} onRetry={() => void refetch()} />
              ) : (
                <ScheduleCalendar schedules={schedules} title="Your defense schedules" />
              )}
            </div>
          </main>
          <Footer />
        </div>
      </div>
    </Layout>
  );
}
