'use client';

import Sidebar from '@/components/common/admin/Sidebar';
import { useState } from 'react';
import PeriodFilter from '@/components/common/workflow/PeriodFilter';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import ScheduleCalendar from '@/components/common/workflow/ScheduleCalendar';
import { RouteSkeleton } from '@/components/common/Feedback';
import { useGetStaffCalendarQuery } from '@/redux/features/authApiSlice';

export default function AdminCalendar() {
  const [period, setPeriod] = useState('');
  const calendar = useGetStaffCalendarQuery({ scope: 'institution', period }, {
    refetchOnMountOrArgChange: true, pollingInterval: 60000,
  });
  return <DashboardShell sidebar={<Sidebar />} notificationsHref="/admin#notifications" dashboardHref="/admin">
    <header className="mb-6">
      <h1 className="rk-page-title">Defense Calendar</h1>
      <p className="mt-1 text-sm text-mutedSlate">All departments · Read-only</p>
    </header>
    <div className="mb-3 print:hidden"><PeriodFilter value={period} change={setPeriod} /></div>
    {calendar.isError ? <p role="alert">Could not load schedules. <button className="rk-link" onClick={calendar.refetch}>Retry</button></p>
      : calendar.currentData ? <ScheduleCalendar key={period} staff periodSelected={!!period} schedules={calendar.currentData} />
      : <RouteSkeleton compact cards={0} label="Loading calendar" />}
  </DashboardShell>;
}
