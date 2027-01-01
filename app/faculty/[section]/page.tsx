'use client';

import { notFound, useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import WorkspaceDashboard from '@/components/common/faculty/WorkspaceDashboard';
import DepartmentReports from '@/components/common/faculty/DepartmentReports';
import FacultyDirectory from '@/components/common/faculty/FacultyDirectory';
import FacultySidebar from '@/components/common/faculty/FacultySidebar';
import DefenseQueue from '@/components/common/faculty/dashboards/DefenseQueue';
import StudentMonitor from '@/components/common/faculty/StudentMonitor';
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
  directory: 'Faculty Directory',
  reports: 'Research Reports',
  'awaiting-dean': 'Final Approvals',
};

const routes: Record<string, string> = {
  applications: 'approvals', nominations: 'approvals/nominations', 'student-registrations': 'student-monitoring',
};

export default function FacultySection() {
  const { section: slug } = useParams<{ section?: string }>();
  const section = !slug ? 'nominations' : Object.keys(routes).find(key => routes[key] === slug) ?? slug;
  const params = useSearchParams();
  const initialId = Number(params.get('id')) || null;
  const department = useAppSelector(state => state.auth.department);
  const collegeDirectory = useAppSelector(state => state.auth.roles.includes('dean')) && section === 'directory';
  if (section === 'dashboard') return <WorkspaceDashboard />;
  if (section === 'tasks' || section === 'calendar') return <WorkspaceDashboard page={section} />;
  if (!Object.hasOwn(pages, section)) notFound();
  const dean = section === 'awaiting-dean';
  const approvals = section === 'applications' || section === 'nominations';
  const subtitle = dean ? 'Review department recommendations and record final decisions.'
    : approvals ? `Review panel nominations and recommend defenses${department ? ` for ${department}` : ''}.`
    : collegeDirectory ? 'Review advising and panel assignments across the college.' : department || undefined;
  const tabs = [
    [['pending-panel-registrations', 'New applicants'], ['panel-registrations', 'Existing accounts']],
  ].find(group => group.some(([slug]) => slug === section));
  return (
    <RequireAuth allow={section === 'directory' ? ['dean', 'department_head'] : [dean ? 'dean' : 'department_head']}>
      <DashboardShell sidebar={<FacultySidebar />} notificationsHref="/faculty/notifications" dashboardHref="/faculty/dashboard">
        <DashboardHeader subtitle={subtitle} title={pages[section]} />
        {tabs && <nav aria-label={pages[section]} className="mb-5 flex w-fit flex-wrap gap-1 rounded-xl border border-brandBorder bg-white p-1">
          {tabs.map(([slug, label]) => <Link key={slug} href={`/faculty/${routes[slug] ?? slug}`} aria-current={slug === section ? 'page' : undefined}
            className={`rounded-lg px-4 py-2.5 text-sm font-semibold ${slug === section ? 'bg-brandNavy text-white' : 'text-brandNavy hover:bg-brandSurface'}`}>{label}</Link>)}
        </nav>}
        {section === 'directory' ? <FacultyDirectory dean={collegeDirectory} />
          : section === 'reports' ? <DepartmentReports key={`${section}-${params.get('stage')}`} initialStage={params.get('stage')} />
          : section === 'student-registrations' ? <StudentMonitor />
          : section === 'panel-registrations' ? <PanelRegistrationReviewQueue />
          : section === 'pending-panel-registrations' ? <PendingPanelRegistrationQueue />
          : <DefenseQueue key={`${section}-${params.toString()}`} dean={dean} nominations={section === 'nominations'}
              initialId={initialId} queue={params.get('queue')} view={params.get('view')} />}
      </DashboardShell>
    </RequireAuth>
  );
}
