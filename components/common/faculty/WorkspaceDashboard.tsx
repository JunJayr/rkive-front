'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { ArrowUpRight, CalendarDays, CheckCircle2, ChevronRight, Clock3, Files, GraduationCap, ListChecks, Users, type LucideIcon } from 'lucide-react';
import { FACULTY_ROLES, ROLE_LABELS, type FacultyRole } from '@/constants/rbac';
import { useAppSelector } from '@/redux/hooks';
import { useGetFacultyWorkloadQuery, useGetPanelSchedulesQuery, useGetPanelStudentsQuery, useGetPublicDepartmentsQuery, type DefenseSchedule, type WorkflowApplication } from '@/redux/features/authApiSlice';
import { departmentsMatch } from '../workflow/facultyGroups';
import DashboardShell from '../workflow/DashboardShell';
import ScheduleCalendar from '../workflow/ScheduleCalendar';
import Panel from '../workflow/Panel';
import { defenseTime, defenseWeek, upcomingDefenses } from '../workflow/schedule';
import { useWorkspaceTasks } from '../panel/ReviewCounts';
import FacultySidebar from './FacultySidebar';
import { groupApplications, mergedSchedules, orderedFaculty, workloadTotal } from './workspaceData';

type Page = 'dashboard' | 'tasks' | 'calendar';
const titles = { dashboard: 'Dashboard', tasks: 'My tasks', calendar: 'Defense calendar' };
const refresh = { pollingInterval: 30000, refetchOnMountOrArgChange: true };

export default function WorkspaceDashboard({ page = 'dashboard' }: { page?: Page }) {
  return <Suspense fallback={<p role="status">Loading workspace…</p>}><Workspace page={page} /></Suspense>;
}

function Workspace({ page }: { page: Page }) {
  const { roles, department } = useAppSelector(state => state.auth);
  const requested = useSearchParams().get('view');
  const assigned = FACULTY_ROLES.filter(role => roles.includes(role));
  const view = assigned.find(role => role === requested) ?? 'all';
  const visible = (role: FacultyRole) => assigned.includes(role) && (view === 'all' || view === role);
  const panel = visible('panel'), head = visible('department_head'), dean = visible('dean');
  const home = assigned.includes('panel') ? '/panel/dashboard' : '/faculty';
  const query = view === 'all' ? '' : `?view=${view}`;
  const taskUrl = `/faculty/tasks${query}`;
  const calendarUrl = `/faculty/calendar${query}`;
  const dashboard = page === 'dashboard';
  const { counts, total, tasks, loading, failed } = useWorkspaceTasks(panel, head, dean);
  const students = useGetPanelStudentsQuery({ page_size: 1 }, { ...refresh, skip: !panel || !dashboard });
  const personal = useGetPanelSchedulesQuery(dashboard ? defenseWeek() : undefined, { ...refresh, skip: !panel || page === 'tasks' });
  const workload = useGetFacultyWorkloadQuery(undefined, { ...refresh, skip: !head || !dashboard });
  const apps = counts.department ?? [];
  const college = counts.college ?? [];
  const schedules = mergedSchedules(panel ? personal.currentData ?? [] : [], [...apps, ...college]);
  const upcoming = upcomingDefenses(schedules);
  const groups = groupApplications(apps);
  const faculty = orderedFaculty(workload.currentData ?? []);
  const stats = students.currentData?.stats;
  const cards: { label: string; value?: number; icon: LucideIcon; href: string }[] = [
    { label: 'My tasks', value: loading || failed ? undefined : total, icon: ListChecks, href: taskUrl },
  ];
  if (panel) cards.push({ label: 'Active advisees', value: stats?.active_advisees, icon: GraduationCap, href: '/panel/students?role=adviser&status=active' });
  if (head) cards.push({ label: 'Research groups', value: counts.department && groups.length, icon: Users, href: '/faculty/reports' });
  if (dean) cards.push({ label: 'College applications', value: counts.college?.length, icon: Files, href: '/faculty/all-applications' });
  if (cards.length === 2) {
    if (panel) cards.push({ label: 'Panel assignments', value: stats?.panel_assignments, icon: Users, href: '/panel/students?role=panelist' });
    if (head) cards.push({ label: 'Applications', value: counts.department?.length, icon: Files, href: '/faculty/applications' });
    if (dean) cards.push({ label: 'Awaiting Dean', value: counts.college?.filter(a => a.status === 'recommended').length, icon: Clock3, href: '/faculty/awaiting-dean' });
  }
  const calendarPending = personal.isLoading || (head && !counts.department) || (dean && !counts.college);
  cards.push({ label: 'Upcoming defenses', value: calendarPending || personal.isError ? undefined : upcoming.length, icon: CalendarDays, href: `${calendarUrl}${query ? '&' : '?'}range=week` });
  const needsRetry = failed || students.isError || personal.isError || workload.isError;
  const base = dashboard ? home : `/faculty/${page}`;
  return (
    <DashboardShell sidebar={<FacultySidebar view={view} />} dashboardHref={home} maxWidth="max-w-[1440px]"
      notificationsHref={assigned.includes('panel') ? '/panel/notifications' : '/faculty/notifications'}>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="rk-page-title">{titles[page]}</h1>
          <p className="mt-1 text-sm text-mutedSlate">{head ? department || 'Department administration' : dean ? 'College-wide review' : 'My assigned groups'}</p>
        </div>
        {assigned.length > 1 && <nav className="flex max-w-full flex-wrap gap-1 rounded-xl border border-brandBorder bg-white p-1 shadow-sm" aria-label="Workspace view">
          {(['all', ...assigned] as const).map(role => <Link key={role} scroll={false}
            href={role === 'all' ? base : `${base}?view=${role}`} aria-current={view === role ? 'page' : undefined}
            className={`grow rounded-lg px-3 py-2.5 text-center text-xs font-semibold transition sm:px-4 sm:text-sm ${role === view ? 'bg-brandNavy text-white' : 'text-slate-600 hover:bg-brandSurface'}`}>
            {role === 'all' ? 'Overview' : ROLE_LABELS[role]}
          </Link>)}
        </nav>}
      </header>
      {needsRetry && <div role="alert" className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
        Some workspace data could not be loaded. <button className="font-bold underline" onClick={() => window.location.reload()}>Retry</button>
      </div>}
      {dashboard && <div className={`mb-5 grid grid-cols-2 gap-3 lg:gap-5 ${cards.length === 5 ? 'xl:grid-cols-5' : 'xl:grid-cols-4'}`}>
        {cards.map(({ label, value, icon: Icon, href }, i) => (
          <Link key={label} href={href} className={`group rounded-2xl border p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-5 ${i ? 'border-brandBorder bg-white text-brandNavy' : 'border-brandNavy bg-brandNavy text-white'}`}>
            <div className="flex items-center justify-between">
              <span className={`grid size-9 place-items-center rounded-xl ${i ? 'bg-brandNavy-50' : 'bg-brandGold text-brandNavy'}`}><Icon size={19} aria-hidden /></span>
              <ArrowUpRight className="opacity-50 group-hover:opacity-100" size={17} aria-hidden />
            </div>
            <div className="mt-3 flex flex-col flex-wrap items-baseline gap-x-3 gap-y-1 sm:flex-row">
              <strong className="text-3xl tabular-nums">{value ?? '—'}</strong>
              <span className={`text-sm font-medium ${i ? 'text-slate-600' : 'text-blue-100'}`}>{label}</span>
            </div>
          </Link>
        ))}
      </div>}
      {page === 'calendar' ? <Calendar key={view} schedules={schedules} panel={panel} head={head} dean={dean} pending={calendarPending && !needsRetry} /> :
        <div className={dashboard ? 'grid gap-5 xl:grid-cols-[1.1fr_1fr]' : ''}>
          <Panel title="Requires attention" className="!rounded-2xl" padded={false}
            actions={dashboard && <Link href={taskUrl} className="rk-link !text-xs">All tasks →</Link>}>
            {!tasks.length && <p className="flex items-center gap-2 p-6 text-sm text-mutedSlate" role="status">
              {!loading && !failed && <CheckCircle2 className="text-success" size={18} aria-hidden />}
              {loading ? 'Loading tasks…' : failed ? 'Some task counts are unavailable.' : 'You’re caught up. No pending reviews.'}
            </p>}
            <ul className="divide-y divide-brandBorder">
              {(dashboard ? tasks.slice(0, 5) : tasks).map(task => <li key={task.href}>
                <Link className="flex items-center gap-3 px-5 py-4 hover:bg-brandSurface sm:px-6" href={task.href}>
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brandGold-50 text-amber-900"><Files size={17} aria-hidden /></span>
                  <span className="grow text-sm font-semibold text-brandNavy">{task.title}<span className="mt-0.5 block text-xs font-normal text-mutedSlate">{task.role}</span></span>
                  <span className="rounded-full bg-brandNavy-50 px-2.5 py-1 text-xs font-bold text-brandNavy">{task.count}</span><ChevronRight size={16} aria-hidden />
                </Link>
              </li>)}
            </ul>
          </Panel>
          {dashboard && <Panel title="Upcoming defenses" description="Next 7 days" padded={false} className="!rounded-2xl"
            actions={<Link href={calendarUrl} className="rk-link !text-xs">Calendar →</Link>}>
            {!upcoming.length && <p className="p-6 text-sm text-mutedSlate">{calendarPending || personal.isError ? needsRetry ? 'Schedule unavailable.' : 'Loading schedule…' : 'No defenses scheduled in the next 7 days.'}</p>}
            {upcoming.slice(0, 4).map(s => <Link key={s.schedule_id} href={calendarUrl}
              className="flex items-center gap-4 border-b border-brandBorder px-5 py-4 last:border-0 hover:bg-brandSurface sm:px-6">
              <time dateTime={s.date} className="w-12 shrink-0 rounded-xl bg-brandNavy-50 py-1.5 text-center text-brandNavy">
                <span className="block text-[10px] font-bold uppercase tracking-widest">{new Date(`${s.date}T12:00`).toLocaleString('en', { month: 'short' })}</span>
                <strong className="text-xl">{s.date.slice(-2)}</strong>
              </time>
              <span className="min-w-0 grow"><span className="block truncate text-sm font-semibold text-brandNavy">{s.research_title || s.group}</span>
                <span className="mt-1 block text-xs text-mutedSlate">{s.stage_label} · {defenseTime(s.start_time)} · {s.venue_or_link || 'Venue pending'}</span>
              </span><ChevronRight size={16} aria-hidden />
            </Link>)}
          </Panel>}
          {dashboard && head && <>
            <Panel title="Department progress" description="Furthest defense stage per research group" className="!rounded-2xl"
              actions={<Link className="rk-link !text-xs" href="/faculty/reports">Reports →</Link>}>
              <div className="space-y-4">
                {['concept', 'proposal', 'final'].map((stage, index) => {
                  const number = groups.filter(([a]) => a.stage === stage).length;
                  return <Link href={`/faculty/reports?stage=${stage}`} key={stage} className="block">
                    <span className="mb-2 flex justify-between text-sm font-medium capitalize">{stage}<strong>{counts.department ? number : '—'}</strong></span>
                    <span className="block h-2 overflow-hidden rounded-full bg-brandSurface"><span className={`block h-full rounded-full ${['bg-brandNavy', 'bg-brandGold', 'bg-success'][index]}`}
                      style={{ width: `${number * 100 / (groups.length || 1)}%` }} /></span>
                  </Link>;
                })}
              </div>
            </Panel>
            <Panel title="Faculty workload" description="Open defense applications across departments" className="!rounded-2xl"
              actions={<Link className="rk-link !text-xs" href="/faculty/directory">Directory →</Link>}>
              {!faculty.length && <p className="text-sm text-mutedSlate">{workload.isLoading ? 'Loading faculty…' : 'No workload data available.'}</p>}
              <ul className="space-y-3">{faculty.slice(0, 4).map(row => <li key={row.id} className="flex items-center gap-3 text-sm">
                <span className="min-w-0 flex-1 truncate font-medium">{row.name}</span>
                <span className="h-2 w-1/3 rounded-full bg-brandSurface"><span className="block h-full rounded-full bg-brandNavy-400"
                  style={{ width: `${100 * workloadTotal(row) / (workloadTotal(faculty[0]) || 1)}%` }} /></span>
                <strong className="w-7 text-right">{workloadTotal(row)}</strong>
              </li>)}</ul>
            </Panel>
          </>}
          {dashboard && dean && <CollegeSummary applications={college} />}
        </div>}
    </DashboardShell>
  );
}

function CollegeSummary({ applications }: { applications: WorkflowApplication[] }) {
  const { data: departments = [] } = useGetPublicDepartmentsQuery();
  const [department, setDepartment] = useState('');
  const rows = applications.filter(app => !department || departmentsMatch(app.department, department, departments));
  return <Panel title="College review" className="!rounded-2xl xl:col-span-2"
    actions={<select className="rk-input !w-auto max-w-full" value={department} onChange={e => setDepartment(e.target.value)} aria-label="College review department">
      <option value="">All departments</option>
      {departments.map(d => <option key={d.name}>{d.name}</option>)}
    </select>}>
    <div className="grid gap-4 sm:grid-cols-3">
      {[
        ['Awaiting Dean', rows.filter(a => a.status === 'recommended').length],
        ['Finally approved', rows.filter(a => a.status === 'approved' && a.dean_approved_at).length],
        ['Returned for revision', rows.filter(a => ['revision_required', 'rejected'].includes(a.status)).length],
      ].map(([title, value]) => <div key={title} className="flex items-center justify-between rounded-xl bg-brandSurface px-4 py-3 text-sm">
        {title}<strong className="text-xl text-brandNavy">{value}</strong>
      </div>)}
    </div>
  </Panel>;
}

function Calendar({ schedules, panel, head, dean, pending }: {
  schedules: DefenseSchedule[]; panel: boolean; head: boolean; dean: boolean; pending: boolean;
}) {
  const [search, setSearch] = useState('');
  const [stage, setStage] = useState('');
  const range = useSearchParams().get('range');
  const [week, setWeek] = useState(range === 'week');
  const rows = (week ? upcomingDefenses(schedules) : schedules).filter(s => (!stage || s.stage === stage)
    && [s.department, s.research_title, s.venue_or_link, s.adviser, s.panel_chair, ...s.panel_members ?? []]
      .join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  return <>
    <div className="mb-5 flex flex-wrap items-center gap-3 print:hidden">
      <input className="rk-input min-w-0 sm:!w-80" type="search" placeholder="Search project, venue, faculty or department" aria-label="Search calendar" value={search} onChange={e => setSearch(e.target.value)} />
      <select className="rk-input !w-auto" aria-label="Defense type" value={stage} onChange={e => setStage(e.target.value)}>
        <option value="">All stages</option><option value="concept">Concept</option><option value="proposal">Proposal</option><option value="final">Final</option>
      </select>
      <button type="button" aria-pressed={week} className={week ? 'rk-btn-primary' : 'rk-btn-secondary'} onClick={() => setWeek(!week)}>Next 7 days</button>
      {panel && <Link href="/panel/schedules" className="rk-link">My schedule</Link>}
      {head && <Link href="/faculty/schedules" className="rk-link">Department schedules</Link>}
      {dean && <Link href="/faculty/dean-schedules" className="rk-link">College schedules</Link>}
      <button type="button" className="rk-btn-secondary print:hidden" onClick={() => window.print()}>Print agenda</button>
    </div>
    <div className="rk-print-agenda">
      {pending ? <p role="status">Loading calendar…</p> : <ScheduleCalendar key={`${week}-${stage}-${search}`} schedules={rows} groupLinks={panel && !head && !dean} title="Defense schedule" emptyText="No defenses match this view." />}
    </div>
  </>;
}
