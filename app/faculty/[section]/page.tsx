'use client';

import { notFound, useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import WorkspaceDashboard from '@/components/common/faculty/WorkspaceDashboard';
import DepartmentReports from '@/components/common/faculty/DepartmentReports';
import FacultySidebar from '@/components/common/faculty/FacultySidebar';
import DefenseQueue from '@/components/common/faculty/dashboards/DefenseQueue';
import StudentMonitor from '@/components/common/faculty/StudentMonitor';
import { DepartmentHeadNominationReviews } from '@/components/common/workflow/NominationReviews';
import { PanelRegistrationReviewQueue, PendingPanelRegistrationQueue } from '@/components/common/workflow/Registrations';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import RequireAuth from '@/components/utils/RequireAuth';
import { useAppSelector } from '@/redux/hooks';

const pages: Record<string, string> = {
  'student-registrations': 'Student Monitoring',
  'panel-registrations': 'Faculty registration',
  'pending-panel-registrations': 'Faculty registration',
  nominations: 'Approval Center',
  applications: 'Approval Center',
  directory: 'Faculty directory',
  reports: 'Research Reports',
  'awaiting-dean': 'Awaiting Dean',
  'all-applications': 'All Applications',
};

const routes: Record<string, string> = {
  applications: 'approvals', nominations: 'approvals/nominations', 'student-registrations': 'student-monitoring',
};

export default function FacultySection() {
  const { section: slug } = useParams<{ section?: string }>();
  const section = !slug ? 'nominations' : Object.keys(routes).find(key => routes[key] === slug) ?? slug;
  const params = useSearchParams();
  const initialId = Number(params.get('id')) || null;
  const ready = params.get('review') === 'ready';
  const department = useAppSelector(state => state.auth.department);
  const collegeDirectory = useAppSelector(state => state.auth.roles.includes('dean')) && section === 'directory';
  if (section === 'dashboard') return <WorkspaceDashboard />;
  if (section === 'tasks' || section === 'calendar') return <WorkspaceDashboard page={section} />;
  if (!Object.hasOwn(pages, section)) notFound();
  const dean = ['awaiting-dean', 'all-applications'].includes(section);
  const tabs = [
    [['pending-panel-registrations', 'New applicants'], ['panel-registrations', 'Existing accounts']],
    [['applications', 'Defense applications'], ['nominations', 'Panel nominations']],
  ].find(group => group.some(([slug]) => slug === section));
  return (
    <RequireAuth allow={section === 'directory' ? ['dean', 'department_head'] : [dean ? 'dean' : 'department_head']}>
      <DashboardShell sidebar={<FacultySidebar />} notificationsHref="/faculty/notifications" dashboardHref="/faculty/dashboard">
        <DashboardHeader subtitle={dean || collegeDirectory ? undefined : department || undefined} title={pages[section]} />
        {tabs && <nav aria-label={pages[section]} className="mb-5 flex w-fit flex-wrap gap-1 rounded-xl border border-brandBorder bg-white p-1">
          {tabs.map(([slug, label]) => <Link key={slug} href={`/faculty/${routes[slug] ?? slug}`} aria-current={slug === section ? 'page' : undefined}
            className={`rounded-lg px-4 py-2.5 text-sm font-semibold ${slug === section ? 'bg-brandNavy text-white' : 'text-brandNavy hover:bg-brandSurface'}`}>{label}</Link>)}
        </nav>}
        {ready && <p className="mb-4 text-sm text-mutedSlate">Showing decisions you can make now. <Link className="rk-link" href={`/faculty/${routes[section] ?? section}`}>Show all</Link></p>}
        {section === 'directory' || section === 'reports'
          ? <DepartmentReports key={`${section}-${params.get('stage')}`} directory={section === 'directory'} initialStage={params.get('stage')} />
          : section === 'student-registrations' ? <StudentMonitor />
          : section === 'panel-registrations' ? <PanelRegistrationReviewQueue />
          : section === 'pending-panel-registrations' ? <PendingPanelRegistrationQueue />
          : section === 'nominations' ? <DepartmentHeadNominationReviews />
          : <DefenseQueue key={`${section}-${initialId}-${ready}`} page={section} initialId={initialId} readyOnly={ready} />}
      </DashboardShell>
    </RequireAuth>
  );
}
