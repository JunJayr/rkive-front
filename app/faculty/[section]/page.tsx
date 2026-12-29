'use client';

import { notFound, useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import WorkspaceDashboard from '@/components/common/faculty/WorkspaceDashboard';
import DepartmentReports from '@/components/common/faculty/DepartmentReports';
import FacultySidebar from '@/components/common/faculty/FacultySidebar';
import { DeanDashboardContent } from '@/components/common/faculty/dashboards/DeanDashboardContent';
import { DepartmentHeadContent } from '@/components/common/faculty/dashboards/DepartmentHeadContent';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import RequireAuth from '@/components/utils/RequireAuth';
import { useAppSelector } from '@/redux/hooks';

const pages: Record<string, string> = {
  'student-registrations': 'Student Monitoring',
  'panel-registrations': 'Faculty registration',
  'pending-panel-registrations': 'Faculty registration',
  nominations: 'Approval center',
  applications: 'Approval center',
  directory: 'Faculty directory',
  reports: 'Research reports',
  schedules: 'Defense Schedules',
  'awaiting-dean': 'Awaiting Dean',
  'all-applications': 'All Applications',
  'dean-schedules': 'Defense Schedules',
};

export default function FacultySection() {
  const { section } = useParams<{ section: string }>();
  const params = useSearchParams();
  const initialId = Number(params.get('id')) || null;
  const ready = params.get('review') === 'ready';
  const panel = useAppSelector(state => state.auth.roles.includes('panel'));
  const home = panel ? '/panel/dashboard' : '/faculty';
  if (section === 'tasks' || section === 'calendar') return <WorkspaceDashboard page={section} />;
  if (!Object.hasOwn(pages, section)) notFound();
  const dean = ['awaiting-dean', 'all-applications', 'dean-schedules'].includes(section);
  const tabs = [
    [['pending-panel-registrations', 'New applicants'], ['panel-registrations', 'Existing accounts']],
    [['applications', 'Defense applications'], ['nominations', 'Panel nominations']],
  ].find(group => group.some(([slug]) => slug === section));
  return (
    <RequireAuth allow={[dean ? 'dean' : 'department_head']}>
      <DashboardShell sidebar={<FacultySidebar />} notificationsHref={panel ? '/panel/notifications' : '/faculty/notifications'} dashboardHref={home} maxWidth="max-w-7xl">
        <DashboardHeader eyebrow={dean ? 'Dean' : 'Department Head'} title={pages[section]} />
        {tabs && <nav aria-label={pages[section]} className="mb-5 flex w-fit flex-wrap gap-1 rounded-xl border border-brandBorder bg-white p-1">
          {tabs.map(([slug, label]) => <Link key={slug} href={`/faculty/${slug}`} aria-current={slug === section ? 'page' : undefined}
            className={`rounded-lg px-4 py-2.5 text-sm font-semibold ${slug === section ? 'bg-brandNavy text-white' : 'text-brandNavy hover:bg-brandSurface'}`}>{label}</Link>)}
        </nav>}
        {ready && <p className="mb-4 text-sm text-mutedSlate">Showing decisions you can make now. <Link className="rk-link" href={`/faculty/${section}`}>Show all</Link></p>}
        {section === 'directory' || section === 'reports'
          ? <DepartmentReports key={`${section}-${params.get('stage')}`} directory={section === 'directory'} initialStage={params.get('stage')} />
          : dean ? <DeanDashboardContent key={initialId} page={section} initialId={initialId} readyOnly={ready} />
          : <DepartmentHeadContent key={initialId} page={section} initialId={initialId} readyOnly={ready} />}
      </DashboardShell>
    </RequireAuth>
  );
}
