'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import {
  ArrowRight, CalendarDays, CheckCircle2, ChevronRight, ClipboardCheck, Files,
  GraduationCap, ListChecks, Users, type LucideIcon,
} from 'lucide-react';
import { RouteSkeleton } from '../Feedback';
import { FACULTY_ROLES, ROLE_LABELS, type FacultyRole } from '@/constants/rbac';
import { useAppSelector } from '@/redux/hooks';
import { useGetStaffCalendarQuery, useGetPanelStudentsQuery } from '@/redux/features/authApiSlice';
import { useAccountDepartment } from '@/hooks/useAccountDepartment';
import DashboardShell from '../workflow/DashboardShell';
import ScheduleCalendar from '../workflow/ScheduleCalendar';
import Panel from '../workflow/Panel';
import { defenseTime, defenseWeek, upcomingDefenses } from '../workflow/schedule';
import { useWorkspaceTasks } from '../panel/ReviewCounts';
import FacultySidebar from './FacultySidebar';
import { groupApplications } from './workspaceData';
import { CollegeOverview, CollegeReview, DepartmentOverview, AssignedGroups } from './dashboards/RoleOverview';

type Page = 'dashboard' | 'tasks' | 'calendar';
const scopes = { panel: 'personal', department_head: 'department', dean: 'college' };
const calendarTabs = { panel: 'My defenses', department_head: 'Department', dean: 'College' };
const refresh = { pollingInterval: 60000, refetchOnMountOrArgChange: true };
const home = '/faculty/dashboard';

export default function WorkspaceDashboard({ page = 'dashboard' }: { page?: Page }) {
  return <Suspense fallback={<RouteSkeleton label="Loading workspace" />}><Workspace page={page} /></Suspense>;
}

function Workspace({ page }: { page: Page }) {
  const { roles } = useAppSelector(state => state.auth);
  const department = useAccountDepartment();
  const params = useSearchParams();
  const calendar = page === 'calendar', dashboard = page === 'dashboard';
  const assigned = FACULTY_ROLES.filter(role => roles.includes(role));
  const requested = calendar && params.has('scope')
    ? assigned.find(role => scopes[role] === params.get('scope')) : params.get('view');
  const view = assigned.find(role => role === requested) ?? 'all';
  const visible = (role: FacultyRole) => assigned.includes(role) && (view === 'all' || view === role);
  const panel = visible('panel'), head = visible('department_head'), dean = visible('dean');
  const combined = view === 'all' && assigned.length > 1;
  const base = `/faculty/${page}`;
  const taskUrl = `/faculty/tasks${view === 'all' ? '' : `?view=${view}`}`;
  const calendarUrl = `/faculty/calendar${view === 'all' ? '' : `?scope=${scopes[view]}`}`;
  const calendarQuery = calendarUrl + (view === 'all' ? '?' : '&');
  const { counts, total, tasks, loading, failed } = useWorkspaceTasks(panel, head, dean);
  const students = useGetPanelStudentsQuery({ page_size: 5, status: 'active' }, { ...refresh, skip: !panel || !dashboard });
  const feed = useGetStaffCalendarQuery({
    scope: view === 'all' ? 'all' : scopes[view], ...(dashboard ? defenseWeek() : {}),
  }, { ...refresh, skip: page === 'tasks' });
  const upcoming = upcomingDefenses(feed.currentData ?? []);
  const stats = students.currentData?.stats;
  const groupCount = counts.department && groupApplications(counts.department).length;
  const title = calendar ? 'Defense Calendar' : !dashboard ? 'My tasks' : combined ? 'Faculty dashboard'
    : dean ? 'Dean dashboard' : head ? 'Department dashboard' : 'Panel & adviser dashboard';
  const subtitle = combined ? 'All assigned roles' : dean ? 'College-wide applications and final approvals'
    : head ? department || 'Department research and faculty oversight' : 'My assigned research groups and reviews';
  const primary = combined ? [taskUrl, 'My tasks'] : dean ? ['/faculty/awaiting-dean', 'Final approvals']
    : head ? ['/faculty/approvals', 'Approval center'] : ['/faculty/academic-requests', 'Academic requests'];
  const cards: { label: string; value?: number; icon: LucideIcon; href: string; tone: string }[] = [];
  if (panel || head) cards.push({ label: 'Pending tasks', value: loading || failed ? undefined : total,
    icon: ListChecks, href: taskUrl, tone: 'bg-amber-50 text-amber-800' });
  if (dean) cards.push({ label: 'College applications', value: counts.college?.length,
    icon: Files, href: '/faculty/awaiting-dean?view=all', tone: 'bg-blue-50 text-blue-700' });
  if (head) cards.push({ label: 'Research groups', value: groupCount,
    icon: Users, href: '/faculty/reports', tone: 'bg-teal-50 text-teal-700' });
  if (panel) cards.push({ label: 'Active advisees', value: stats?.active_advisees,
    icon: GraduationCap, href: '/faculty/students?role=adviser&status=active', tone: 'bg-blue-50 text-blue-700' });
  if (!combined && dean) cards.push(
    { label: 'Awaiting my approval', value: counts.dean, icon: ClipboardCheck,
      href: '/faculty/awaiting-dean?review=ready', tone: 'bg-amber-50 text-amber-800' },
    { label: 'Approved applications', value: counts.college?.filter(a => a.status === 'approved' && a.dean_approved_at).length,
      icon: CheckCircle2, href: '/faculty/awaiting-dean?view=approved', tone: 'bg-emerald-50 text-emerald-700' });
  if (!combined && head) cards.push({ label: 'Defense applications', value: counts.department?.length,
    icon: Files, href: '/faculty/approvals', tone: 'bg-blue-50 text-blue-700' });
  if (!combined && panel) cards.push({ label: 'Panel assignments', value: stats?.panel_assignments,
    icon: Users, href: '/faculty/students?role=panelist&status=active', tone: 'bg-teal-50 text-teal-700' });
  cards.push({ label: 'Defenses in 7 days', value: feed.currentData && upcoming.length,
    icon: CalendarDays, href: `${calendarQuery}range=week`, tone: 'bg-violet-50 text-violet-700' });
  const error = failed || feed.isError || students.isError;
  return <DashboardShell sidebar={<FacultySidebar />} dashboardHref={home} notificationsHref="/faculty/notifications">
    <header className="mb-5 flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-serif text-[30px] font-bold leading-tight tracking-tight text-[#102747] sm:text-[36px]">{title}</h1>
        <p className="mt-1 break-words text-sm text-slate-600">{subtitle}</p>
      </div>
      {dashboard && <div className="flex flex-wrap gap-2 print:hidden">
        <Link href={calendarUrl} className="rk-btn-secondary"><CalendarDays size={16} />Calendar</Link>
        <Link href={primary[0]} className="rk-btn-primary">{primary[1]} <ArrowRight size={15} /></Link>
      </div>}
    </header>
    {assigned.length > 1 && <nav className="mb-5 flex w-fit max-w-full flex-wrap gap-1 rounded-xl border border-brandBorder bg-white p-1 shadow-sm" aria-label="Workspace view">
      {(['all', ...assigned] as const).map(role => <Link key={role} scroll={false}
        href={role === 'all' ? base : calendar ? `${base}?scope=${scopes[role]}` : `${base}?view=${role}`} aria-current={view === role ? 'page' : undefined}
        className={`grow rounded-lg px-3 py-2.5 text-center text-xs font-semibold sm:px-4 sm:text-sm ${role === view ? 'bg-brandNavy text-white' : 'text-slate-600 hover:bg-brandSurface'}`}>
        {role === 'all' ? calendar ? 'All' : 'Overview' : calendar ? calendarTabs[role] : ROLE_LABELS[role]}
      </Link>)}
    </nav>}
    {error && <div role="alert" className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
      Some workspace data could not be loaded. <button className="font-bold underline" onClick={() => window.location.reload()}>Retry</button>
    </div>}
    {dashboard && <section aria-label="Overview" className={`mb-5 grid grid-cols-2 gap-3 lg:gap-4 ${cards.length === 5 ? 'xl:grid-cols-5' : 'lg:grid-cols-4'}`}>
      {cards.map(({ label, value, href, icon: Icon, tone }) => <Link key={label} href={href}
        className="group min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-blue-300 hover:shadow-md">
        <span className="flex items-center justify-between gap-1">
          {value === undefined && !error ? <span className="rk-skeleton h-8 w-10" /> :
            <strong className="text-[28px] leading-tight tabular-nums text-brandNavy">{value ?? '—'}</strong>}
          <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${tone}`}><Icon size={18} aria-hidden /></span>
        </span>
        <span className="mt-2 block text-sm font-medium text-slate-600 group-hover:text-brandNavy">{label}</span>
      </Link>)}
    </section>}
    {calendar ? feed.isError ? null : !feed.currentData ? <RouteSkeleton compact cards={0} label="Loading calendar" /> :
      <ScheduleCalendar staff key={view} schedules={feed.currentData} initialWeek={params.get('range') === 'week'} initialEvent={Number(params.get('event')) || undefined}
        applicationHref={id => counts.department?.some(a => a.application_id === id) ? `/faculty/approvals?id=${id}`
          : counts.college?.some(a => a.application_id === id) ? `/faculty/awaiting-dean?id=${id}` : `/faculty/students/${id}`} /> :
      <div className={dashboard ? 'grid items-start gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]' : ''}>
        {dashboard && <div className="grid min-w-0 gap-5">
          {dean && <CollegeOverview applications={counts.college} />}
          {head && <DepartmentOverview applications={counts.department} department={department} collegeAccess={assigned.includes('dean')} />}
          {panel && <AssignedGroups rows={students.currentData?.results} failed={students.isError} />}
        </div>}
        <div className="grid min-w-0 gap-5">
          {(!dashboard || !dean || combined) && <Panel title="Requires attention" className="!rounded-2xl" padded={false}
            actions={dashboard && <Link href={taskUrl} className="rk-link text-xs">All tasks →</Link>}>
            {!tasks.length && <p className="flex items-center gap-2 p-5 text-sm text-mutedSlate" role="status">
              {!loading && !failed && <CheckCircle2 className="text-success" size={18} aria-hidden />}
              {loading ? 'Loading tasks…' : failed ? 'Some task counts are unavailable.' : 'No pending reviews.'}
            </p>}
            <ul className="divide-y divide-brandBorder">
              {(dashboard ? tasks.slice(0, 5) : tasks).map(task => <li key={task.href}>
                <Link className="flex items-center gap-3 px-5 py-3.5 hover:bg-brandSurface" href={task.href}>
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-800"><ClipboardCheck size={16} /></span>
                  <span className="grow text-sm font-semibold text-brandNavy">{task.title}
                    {combined && <span className="block text-xs font-normal text-mutedSlate">{task.role}</span>}</span>
                  <strong className="text-sm tabular-nums">{task.count}</strong><ChevronRight size={15} />
                </Link>
              </li>)}
            </ul>
          </Panel>}
          {dashboard && <Panel title="Upcoming defenses" description="Next 7 days" padded={false} className="!rounded-2xl"
            actions={<Link href={calendarUrl} className="rk-link text-xs">View calendar →</Link>}>
            {!upcoming.length && <p className="p-5 text-sm text-mutedSlate">{feed.isError ? 'Schedule unavailable.' : !feed.currentData ? 'Loading schedule…' : 'No defenses scheduled this week.'}</p>}
            {upcoming.slice(0, 4).map(s => <Link key={s.schedule_id} href={`${calendarQuery}event=${s.schedule_id}`}
              className="flex items-center gap-3 border-b border-brandBorder px-5 py-4 last:border-0 hover:bg-brandSurface">
              <time dateTime={s.date} className="w-12 shrink-0 rounded-lg border border-slate-200 py-1.5 text-center text-brandNavy">
                <span className="block text-[10px] font-bold uppercase tracking-widest">{new Date(`${s.date}T12:00`).toLocaleString('en', { month: 'short' })}</span>
                <strong className="text-xl">{s.date.slice(-2)}</strong>
              </time>
              <span className="min-w-0 grow">
                <span className="block truncate text-sm font-semibold text-brandNavy">{s.research_title || s.group}</span>
                <span className="mt-1 block truncate text-xs text-mutedSlate">{defenseTime(s.start_time)} · {s.stage_label}</span>
                <span className={`block truncate text-xs ${s.published ? 'text-emerald-700' : 'text-amber-800'}`}>{s.published ? 'Confirmed' : 'Tentative'} · {s.venue_or_link || 'Venue pending'}</span>
              </span><ChevronRight size={16} />
            </Link>)}
          </Panel>}
          {dashboard && dean && <CollegeReview applications={counts.college} />}
        </div>
      </div>}
  </DashboardShell>;
}
