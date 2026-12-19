'use client';

import { notFound, useParams, useSearchParams } from 'next/navigation';
import FacultySidebar from '@/components/common/faculty/FacultySidebar';
import { DeanDashboardContent } from '@/components/common/faculty/dashboards/DeanDashboardContent';
import { DepartmentHeadContent } from '@/components/common/faculty/dashboards/DepartmentHeadContent';
import PanelBreadcrumbs from '@/components/common/panel/PanelBreadcrumbs';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import RequireAuth from '@/components/utils/RequireAuth';
import { useAppSelector } from '@/redux/hooks';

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
  const panel = useAppSelector(state => state.auth.roles.includes('panel'));
  const home = panel ? '/panel/dashboard' : '/faculty';
  if (!Object.hasOwn(pages, section)) notFound();
  const dean = ['awaiting-dean', 'all-applications', 'dean-schedules'].includes(section);
  return (
    <RequireAuth allow={[dean ? 'dean' : 'department_head']}>
      <DashboardShell sidebar={<FacultySidebar />} notificationsHref={panel ? '/panel/notifications' : '/faculty/notifications'} dashboardHref={home} maxWidth="max-w-6xl">
        <PanelBreadcrumbs items={[{ label: 'Dashboard', href: home }, { label: pages[section] }]} />
        <DashboardHeader eyebrow={dean ? 'Dean' : 'Department Head'} title={pages[section]} />
        {dean ? <DeanDashboardContent key={initialId} page={section} initialId={initialId} />
          : <DepartmentHeadContent key={initialId} page={section} initialId={initialId} />}
      </DashboardShell>
    </RequireAuth>
  );
}
