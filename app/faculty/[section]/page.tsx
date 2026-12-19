'use client';

import { notFound, useParams, useSearchParams } from 'next/navigation';
import FacultySidebar from '@/components/common/faculty/FacultySidebar';
import { DeanDashboardContent } from '@/components/common/faculty/dashboards/DeanDashboardContent';
import { DepartmentHeadContent } from '@/components/common/faculty/dashboards/DepartmentHeadContent';
import PanelBreadcrumbs from '@/components/common/panel/PanelBreadcrumbs';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import RequireAuth from '@/components/utils/RequireAuth';

const pages: Record<string, string> = {
  'student-registrations': 'Student Registrations',
  'panel-registrations': 'Panel Registrations',
  'pending-panel-registrations': 'New Panel Registrations',
  nominations: 'Panel Nominations',
  applications: 'Defense Applications',
  schedules: 'Defense Schedules',
  'awaiting-dean': 'Awaiting Dean',
  'all-applications': 'All Applications',
  'dean-schedules': 'Defense Schedules',
};

export default function FacultySection() {
  const { section } = useParams<{ section: string }>();
  const initialId = Number(useSearchParams().get('id')) || null;
  if (!Object.hasOwn(pages, section)) notFound();
  const dean = ['awaiting-dean', 'all-applications', 'dean-schedules'].includes(section);
  return (
    <RequireAuth allow={[dean ? 'dean' : 'department_head']}>
      <DashboardShell sidebar={<FacultySidebar />} notificationsHref="/faculty/notifications" dashboardHref="/faculty" maxWidth="max-w-6xl">
        <PanelBreadcrumbs items={[{ label: 'Faculty Overview', href: '/faculty' }, { label: pages[section] }]} />
        <DashboardHeader eyebrow={dean ? 'Dean' : 'Department Head'} title={pages[section]} />
        {dean ? <DeanDashboardContent key={initialId} page={section} initialId={initialId} />
          : <DepartmentHeadContent key={initialId} page={section} initialId={initialId} />}
      </DashboardShell>
    </RequireAuth>
  );
}
