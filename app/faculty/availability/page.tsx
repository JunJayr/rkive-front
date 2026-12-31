'use client';

import FacultySidebar from '@/components/common/faculty/FacultySidebar';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Availability from '@/components/common/workflow/Availability';
import RequireAuth from '@/components/utils/RequireAuth';

export default function AvailabilityPage() {
  return <RequireAuth allow={['panel']}>
    <DashboardShell sidebar={<FacultySidebar />} notificationsHref="/faculty/notifications" dashboardHref="/faculty/dashboard">
      <Availability />
    </DashboardShell>
  </RequireAuth>;
}
