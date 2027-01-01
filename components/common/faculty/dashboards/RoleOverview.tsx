'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Workload } from '../FacultyDirectory';
import StudentDrawer from '../StudentDrawer';
import { ChevronRight } from 'lucide-react';
import {
  useGetFacultyWorkloadQuery, useGetPublicDepartmentsQuery,
  type PanelStudentRow, type WorkflowApplication,
} from '@/redux/features/authApiSlice';
import { StatusBadge } from '../../Feedback';
import Panel from '../../workflow/Panel';
import { departmentsMatch } from '../../workflow/facultyGroups';
import { deanQueue, departmentTotals, groupApplications, orderedFaculty, workloadTotal } from '../workspaceData';

const muted = 'text-sm text-mutedSlate';
const link = 'rk-link text-xs';
const card = 'min-w-0 !rounded-2xl';

export function CollegeOverview({ applications }: { applications?: WorkflowApplication[] }) {
  const { data: departments = [] } = useGetPublicDepartmentsQuery();
  const [filter, setFilter] = useState('');
  const name = (label: string) => departments.find(d => departmentsMatch(label, d.name, departments))?.name ?? label.trim();
  const totals = departmentTotals(applications ?? [], name);
  const queue = deanQueue(applications ?? []).filter(a => !filter || (name(a.department || '') || 'Unassigned') === filter);
  const max = totals[0]?.applications || 1;
  return <>
    <Panel title="Final approvals" description="Oldest department recommendations first" className={card} padded={false}
      actions={<Link className={link} href="/faculty/awaiting-dean?review=ready">Review all →</Link>}>
      {totals.length > 1 && <div className="px-5 pt-4">
        <select className="rk-input max-w-full" aria-label="Filter final approvals by department" value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="">All departments</option>
          {totals.map(t => <option key={t.name}>{t.name}</option>)}
        </select>
      </div>}
      {!queue.length && <p className={`p-5 ${muted}`}>{applications ? 'No applications awaiting your approval.' : 'Approval data unavailable.'}</p>}
      <ul className="divide-y divide-brandBorder">{queue.slice(0, 4).map(app => {
        const date = app.dh_recommended_at ? new Date(app.dh_recommended_at) : null;
        const days = date && Math.max(0, Math.floor((Date.now() - date.getTime()) / 86400000));
        return <li key={app.application_id}>
          <Link className="flex items-center gap-3 px-5 py-4 hover:bg-brandSurface" href={`/faculty/awaiting-dean?id=${app.application_id}`}>
            <span className="min-w-0 flex-1">
              <strong className="block truncate text-sm text-brandNavy">{app.research_title || app.lead_researcher || 'Untitled research'}</strong>
              <span className="mt-1 block truncate text-xs text-mutedSlate">{app.department} · {app.stage_label}</span>
            </span>
            {date && days !== null && <time dateTime={date.toISOString()} className="rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-900">
              {days ? `${days} day${days === 1 ? '' : 's'}` : 'Under 1 day'}
            </time>}
            <ChevronRight size={15} />
          </Link>
        </li>;
      })}</ul>
    </Panel>
    <Panel title="Applications by department" description="All defense stages" className={card}
      actions={<Link href="/faculty/awaiting-dean?view=all" className={link}>Applications →</Link>}>
      {!totals.length && <p className={muted}>{applications ? 'No applications yet.' : 'Department data unavailable.'}</p>}
      <ul className="max-h-80 space-y-5 overflow-auto">{totals.map(t => <li key={t.name}>
        <div className="flex items-baseline justify-between gap-3 text-sm text-brandNavy">
          <strong className="min-w-0 break-words">{t.name}</strong><strong>{t.applications}</strong>
        </div>
        <div className="my-2 h-2 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-brandNavy" style={{ width: `${100*t.applications/max}%` }} />
        </div>
        <p className="text-xs text-mutedSlate">{t.pending} awaiting my approval · {t.approved} approved</p>
      </li>)}</ul>
    </Panel>
  </>;
}

export function CollegeReview({ applications }: { applications?: WorkflowApplication[] }) {
  const [filter, setFilter] = useState('');
  const { data: departments = [] } = useGetPublicDepartmentsQuery();
  const rows = (applications ?? []).filter(a => !filter || departmentsMatch(a.department, filter, departments));
  const statuses = [
    ['Awaiting Dean', rows.filter(a => a.status === 'recommended').length, 'bg-amber-500'],
    ['Approved', rows.filter(a => a.status === 'approved' && a.dean_approved_at).length, 'bg-emerald-600'],
    ['Returned for revision', rows.filter(a => a.status === 'revision_required').length, 'bg-blue-600'],
    ['Rejected', rows.filter(a => a.status === 'rejected').length, 'bg-rose-600'],
  ] as const;
  return <Panel title="College review" description="Application status by department" className={card}>
    <select className="rk-input mb-4 max-w-full" value={filter} onChange={e => setFilter(e.target.value)} aria-label="College review department">
      <option value="">All departments</option>
      {departments.filter(d => applications?.some(a => departmentsMatch(a.department, d.name, departments)))
        .map(d => <option key={d.name}>{d.name}</option>)}
    </select>
    <ul className="space-y-3">{statuses.map(([label, count, tone]) => <li key={label} className="flex items-center gap-2 text-sm">
      <span className={`size-2 rounded-full ${tone}`} />{label}<strong className="ml-auto tabular-nums">{applications ? count : '—'}</strong>
    </li>)}</ul>
  </Panel>;
}

export function DepartmentOverview({ applications, department, collegeAccess }: { applications?: WorkflowApplication[]; department?: string | null; collegeAccess: boolean }) {
  const workload = useGetFacultyWorkloadQuery(undefined, { pollingInterval: 60000, refetchOnMountOrArgChange: true });
  const [selected, setSelected] = useState<number>();
  const person = workload.currentData?.find(row => row.id === selected);
  const { data: departments = [] } = useGetPublicDepartmentsQuery();
  const faculty = orderedFaculty((workload.currentData ?? []).filter(row => !collegeAccess || departmentsMatch(row.department, department, departments)));
  const groups = groupApplications(applications ?? []);
  return <>
    <Panel title="Department progress" description="Highest defense stage reached by each research group" className={card}
      actions={<Link className={link} href="/faculty/reports">Reports →</Link>}>
      {!applications ? <p className={muted}>Progress data unavailable.</p> : <div className="space-y-4">
        {['concept', 'proposal', 'final'].map((stage, index) => {
          const count = groups.filter(([a]) => a.stage === stage).length;
          return <Link href={`/faculty/reports?stage=${stage}`} key={stage} className="group block">
            <span className="mb-2 flex justify-between text-sm font-medium text-brandNavy group-hover:underline">
              <span className="first-letter:uppercase">{stage} defense</span><strong>{count}</strong>
            </span>
            <span className="block h-2 overflow-hidden rounded-full bg-slate-100"><span className={`block h-full rounded-full ${['bg-brandNavy', 'bg-brandGold', 'bg-emerald-600'][index]}`}
              style={{ width: `${100 * count / (groups.length || 1)}%` }} /></span>
          </Link>;
        })}
      </div>}
    </Panel>
    <Panel title="Faculty workload" description="Active assignments by role" className={card} padded={false}
      actions={<Link className={link} href="/faculty/directory">Directory →</Link>}>
      {workload.isError ? <button className="rk-link m-5" onClick={() => workload.refetch()}>Retry loading faculty</button>
        : !faculty.length ? <p className={`p-5 ${muted}`}>{workload.isLoading ? 'Loading faculty…' : 'No department workload available.'}</p>
        : <ul className="divide-y divide-brandBorder">{faculty.slice(0, 5).map(row => <li key={row.id}>
          <button aria-haspopup="dialog" onClick={() => setSelected(row.id)} className="flex w-full items-center gap-4 px-5 py-3 text-left hover:bg-brandSurface">
            <span className="min-w-0 flex-1">
              <strong className="block truncate text-sm text-brandNavy">{row.name}</strong>
              <span className="mt-1 block text-xs text-mutedSlate">{row.adviser} adviser · {row.chair} chair · {row.member} member</span>
            </span>
            <span className="hidden h-2 w-1/4 rounded-full bg-slate-100 sm:block"><span className="block h-full rounded-full bg-brandNavy"
              style={{ width: `${100 * workloadTotal(row) / (workloadTotal(faculty[0]) || 1)}%` }} /></span>
            <strong className="w-6 text-right tabular-nums text-brandNavy">{workloadTotal(row)}</strong>
          </button>
        </li>)}</ul>}
      {person && <Workload person={person} close={() => setSelected(undefined)} />}
    </Panel>
  </>;
}

export function AssignedGroups({ rows, failed }: { rows?: PanelStudentRow[]; failed: boolean }) {
  const [selected, setSelected] = useState<string>();
  return <Panel title="My research groups" description="Most recent active submissions" className={card} padded={false}
    actions={<Link href="/faculty/students" className={link}>My students →</Link>}>
    {!rows?.length && <p className={`p-5 ${muted}`}>{failed ? 'Assigned groups unavailable.' : !rows ? 'Loading groups…' : 'No active assignments yet.'}</p>}
    <ul className="divide-y divide-brandBorder">{rows?.map(row => <li key={row.id}>
      <button aria-haspopup="dialog" onClick={() => setSelected(String(row.id))} className="flex w-full flex-wrap items-center gap-3 px-5 py-4 text-left hover:bg-brandSurface">
        <span className="min-w-0 flex-1 basis-48">
          <strong className="line-clamp-2 break-words text-sm text-brandNavy">{row.research_title || row.lead_researcher || row.student.name}</strong>
          <span className="mt-1 block truncate text-xs text-mutedSlate">{row.stage_label} · {row.my_role_label}</span>
        </span>
        <StatusBadge status={row.status} label={row.status === 'awaiting_submission' ? 'Awaiting nomination' : undefined} />
        <ChevronRight className="hidden sm:block" size={15} />
      </button>
    </li>)}</ul>
    {selected && <StudentDrawer id={selected} close={() => setSelected(undefined)} />}
    <div className="flex flex-wrap gap-3 border-t border-brandBorder px-5 py-4">
      <Link className="rk-btn-secondary rk-btn-sm" href="/faculty/students?status=active&role=adviser">My advisees</Link>
      <Link className="rk-btn-secondary rk-btn-sm" href="/faculty/students?status=active&role=panelist">Panel assignments</Link>
    </div>
  </Panel>;
}
