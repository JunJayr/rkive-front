'use client';

import Sidebar from '@/components/common/admin/Sidebar';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Availability from '@/components/common/workflow/Availability';

export default function VenuesPage() {
  return <DashboardShell sidebar={<Sidebar />} notificationsHref="/admin#notifications" dashboardHref="/admin">
    <Availability rooms />
  </DashboardShell>;
}
