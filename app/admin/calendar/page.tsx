'use client';

import Sidebar from '@/components/common/admin/Sidebar';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import ScheduleCalendar from '@/components/common/workflow/ScheduleCalendar';
import { RouteSkeleton } from '@/components/common/Feedback';
import { useGetStaffCalendarQuery } from '@/redux/features/authApiSlice';

export default function AdminCalendar() {
  const calendar = useGetStaffCalendarQuery({ scope: 'institution' }, {
    refetchOnMountOrArgChange: true, pollingInterval: 60000,
  });
  return <DashboardShell sidebar={<Sidebar />} notificationsHref="/admin#notifications" dashboardHref="/admin">
    <header className="mb-6">
      <h1 className="rk-page-title">Defense Calendar</h1>
      <p className="rk-page-subtitle">View scheduled defenses across all departments.</p>
    </header>
    {calendar.isError ? <p role="alert">Could not load schedules. <button className="rk-link" onClick={calendar.refetch}>Retry</button></p>
      : calendar.currentData ? <ScheduleCalendar staff schedules={calendar.currentData} />
      : <RouteSkeleton compact cards={0} label="Loading calendar" />}
  </DashboardShell>;
}
