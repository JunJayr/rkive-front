'use client';

import Link from 'next/link';
import { FiArrowLeft } from 'react-icons/fi';

import Footer from '@/components/common/Footer';
import PanelSidebar from '@/components/common/panel/Sidebar';
import { ActionSpinner, Notice } from '@/components/common/Feedback';
import ScheduleCalendar from '@/components/common/workflow/ScheduleCalendar';
import { workflowErrorText } from '@/components/common/workflow/errors';
import { useGetPanelSchedulesQuery } from '@/redux/features/authApiSlice';
import Topbar from '@/components/common/workflow/Topbar';

/** Panelist schedule calendar from GET /panel/schedule/ (backend-scoped to
 * defenses where the signed-in panelist is assigned). */
export default function PanelSchedulePage() {
  const { data: schedules = [], isLoading, isError, error, refetch } = useGetPanelSchedulesQuery();

  return (
    <div className="flex min-h-screen bg-[#F4F6FA]">
      <PanelSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <main className="flex-1 px-5 pb-16 pt-24 sm:px-8 md:pt-10">
          <div className="mx-auto w-full max-w-5xl space-y-6">
            <Topbar notificationsHref="/panel#notifications" dashboardHref="/panel" />
            <header>
              <Link href="/panel" className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-[#142F63] hover:underline">
                <FiArrowLeft size={14} /> Panel workspace
              </Link>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-600">RKIVE / Panel Schedule</p>
              <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#142F63]">Assigned Defense Schedules</h1>
              <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-500">
                Proposed and confirmed defenses where you are assigned as adviser or panel member.
              </p>
            </header>

            {isLoading ? (
              <ActionSpinner label="Loading schedule" />
            ) : isError ? (
              <Notice tone="error" title="Schedule could not be loaded." message={workflowErrorText(error)} onRetry={() => void refetch()} />
            ) : (
              <ScheduleCalendar schedules={schedules} title="Your assigned defenses" />
            )}
          </div>
        </main>
        <Footer />
      </div>
    </div>
  );
}
