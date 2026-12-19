'use client';

import Link from 'next/link';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { CalendarDays, CheckCircle2, ClipboardList, Eye, Mail, RefreshCw, Search, Users } from 'lucide-react';

import PanelSidebar from '@/components/common/panel/Sidebar';
import PanelBreadcrumbs from '@/components/common/panel/PanelBreadcrumbs';
import PaginationBar from '@/components/common/panel/PaginationBar';
import { EmptyState, Notice, StatusBadge } from '@/components/common/Feedback';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import InvitationCard from '@/components/common/panel/InvitationCard';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Panel from '@/components/common/workflow/Panel';
import StatCard from '@/components/common/workflow/StatCard';
import { workflowErrorText } from '@/components/common/workflow/errors';
import {
  useGetDepartmentsQuery,
  useGetMyPanelAssignmentsQuery,
  useGetPanelInvitationsQuery,
  useGetPanelRegistrationQuery,
  useRespondAssignmentMutation,
  type PanelInvitation,
  useGetRosterGroupsQuery,
  useGetPanelStudentsQuery,
  type PanelListParams,
} from '@/redux/features/authApiSlice';

const RESPONSE_OPTIONS = [
  { value: '', label: 'All responses' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'pending', label: 'Pending response' },
  { value: 'declined', label: 'Declined' },
];
const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'pending', label: 'Pending review' },
  { value: 'adviser_endorsed', label: 'Adviser endorsed' },
  { value: 'panel_review', label: 'Panel review' },
  { value: 'recommended', label: 'Recommended' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'revision_required', label: 'Revision required' },
];

const STAGE_OPTIONS = [
  { value: '', label: 'All defense stages' },
  { value: 'concept', label: 'Concept Defense' },
  { value: 'proposal', label: 'Proposal Defense' },
  { value: 'final', label: 'Final Defense' },
];

const ROLE_OPTIONS = [
  { value: '', label: 'All roles' },
  { value: 'adviser', label: 'Adviser' },
  { value: 'panelist', label: 'Panel' },
];

const SORT_OPTIONS = [
  { value: '', label: 'Latest activity' },
  { value: 'defense_date', label: 'Next defense date' },
  { value: 'title', label: 'Research title' },
  { value: 'lead', label: 'Student name' },
];

function AssignedStudentsInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const getParam = (name: string, fallback = '') => searchParams.get(name) || fallback;

  const assignments = getParam('tab') === 'assignments';
  const response = getParam('response');
  const { data: groups = [] } = useGetRosterGroupsQuery();
  const initialGroups = groups.filter(group => !group.has_defenses);
  const q = getParam('q');
  const department = getParam('department');
  const status = getParam('status');
  const stage = getParam('stage');
  const role = getParam('role');
  const sort = getParam('sort');
  const page = Math.max(1, Number(getParam('page', '1')) || 1);
  const pageSize = [10, 25, 50].includes(Number(getParam('page_size', '10'))) ? Number(getParam('page_size', '10')) : 10;

  const [searchInput, setSearchInput] = useState(q);
  const { data: departments = [] } = useGetDepartmentsQuery();

  const updateParams = (updates: Record<string, string | number | null>) => {
    const next = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === '' || value === undefined) next.delete(key);
      else next.set(key, String(value));
    });
    const qs = next.toString();
    router.replace(qs ? `/panel/students?${qs}` : '/panel/students', { scroll: false });
  };

  // Debounced search writes back to the URL so filters persist across pages.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput.trim() !== q) updateParams({ q: searchInput.trim() || null, page: 1 });
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const queryParams: PanelListParams = useMemo(() => ({
    ...(q ? { q } : {}),
    ...(department ? { department } : {}),
    ...(status ? { status } : {}),
    ...(stage ? { stage } : {}),
    ...(role ? { role } : {}),
    ...(sort ? { sort } : {}),
    page,
    page_size: pageSize,
  }), [q, department, status, stage, role, sort, page, pageSize]);

  const students = useGetPanelStudentsQuery(queryParams);
  const assigned = useGetMyPanelAssignmentsQuery({ q, department, stage, response, page, page_size: pageSize }, { skip: !assignments });
  const { data, isLoading, isFetching, isError, error, refetch } = assignments ? assigned : students;
  const rows = (data?.results ?? []).map(row => ({
    ...row,
    key: 'assignment_id' in row ? row.assignment_id : row.application_id,
    student: 'student' in row ? row.student : { name: row.lead_researcher, email: '' },
    status: 'status' in row ? row.status : row.application_status,
    response: 'response' in row ? row.response : '',
    role: row.position === 'adviser' || ('my_role' in row && row.my_role.startsWith('adviser')) ? 'Adviser' : 'Panel',
    canView: row.application_id && (!('response' in row) || row.response === 'accepted' || row.position === 'adviser'),
  }));
  const stats = students.data?.stats;
  const hasFilters = Boolean(q || department || status || stage || role || sort || response);
  const { data: invitations = [], refetch: refetchInvitations } = useGetPanelInvitationsQuery(undefined, { refetchOnMountOrArgChange: true, pollingInterval: 30000 });
  const { data: panelRegistration } = useGetPanelRegistrationQuery(undefined, { refetchOnMountOrArgChange: true });
  const [respondAssignment, { isLoading: responding }] = useRespondAssignmentMutation();
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const registrationApproved = panelRegistration?.eligible ?? panelRegistration?.status === 'approved';
  const onRespond = async (invitation: PanelInvitation, accept: boolean, reason: string) => {
    setBusyId(`invite-${invitation.assignment_id}`);
    setNotice(null);
    try {
      await respondAssignment({ assignmentID: invitation.assignment_id, decision: accept ? 'accept' : 'decline', reason }).unwrap();
      setNotice({ type: 'ok', text: `Invitation ${accept ? 'accepted' : 'declined'}.` });
      await Promise.all([refetchInvitations(), refetch()]);
      return true;
    } catch (err) {
      setNotice({ type: 'err', text: workflowErrorText(err) });
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const resetFilters = () => {
    setSearchInput('');
    router.replace(assignments ? '/panel/students?tab=assignments' : '/panel/students', { scroll: false });
  };

  const selectClass = 'rk-input';
  const labelClass = 'block text-xs font-bold text-mutedSlate mb-1';

  return (
    <DashboardShell sidebar={<PanelSidebar />} notificationsHref="/panel/notifications" dashboardHref="/panel" maxWidth="max-w-6xl">
      <PanelBreadcrumbs items={[{ label: 'Dashboard', href: '/panel' }, { label: 'Assigned Students' }]} />
      <DashboardHeader
        eyebrow="Panel / Adviser workspace"
        title="Assigned Students"
        subtitle="Manage and review students and research groups assigned to your panel."
      />

      <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Assigned student statistics">
        <StatCard label="Total assigned students" value={stats?.total_students ?? 0} icon={Users} tone="navy" detail="Distinct lead students" />
        <StatCard label="Active research groups" value={stats?.active_research_groups ?? 0} icon={ClipboardList} tone="navy" detail="Groups you advise or panel" />
        <StatCard label="Students with upcoming defenses" value={stats?.students_with_upcoming_defenses ?? 0} icon={CalendarDays} tone="gold" detail="Scheduled ahead" />
        <StatCard label="Completed defenses" value={stats?.completed_defenses ?? 0} icon={CheckCircle2} tone="success" detail="Approved applications" />
      </section>

      {!!initialGroups.length && <Panel title="Groups awaiting nomination" className="mb-6">
        {initialGroups.map(g => <Link className="rk-link block py-2" key={`${g.student_id}:${g.nomination_id}`}
          href={`/panel/students/group-${g.student_id}-${g.nomination_id ?? 'new'}`}>
          {g.student} · {g.research_title || g.department} · View details
        </Link>)}
      </Panel>}
      <div className="mb-4 flex flex-wrap gap-2">
        {[false, true].map(tab => <button key={String(tab)} aria-pressed={assignments === tab}
          className={assignments === tab ? 'rk-btn-primary' : 'rk-btn-secondary'}
          onClick={() => updateParams({ tab: tab ? 'assignments' : null, page: 1, role: null, sort: null, status: null, response: null })}>
          {tab ? `Assignments (${invitations.length} pending)` : 'Students'}
        </button>)}
      </div>
      {assignments && <>
      {notice ? (
        <div className="mb-6">
          <Notice tone={notice.type === 'ok' ? 'success' : 'error'} title={notice.type === 'ok' ? 'Done' : 'Action needed'} message={notice.text} />
        </div>
      ) : null}

      <Panel
        title={
          <span className="flex items-center gap-2">
            <Mail size={16} className="text-brandNavy" aria-hidden /> Panel invitations
          </span>
        }
        actions={<span className="rounded-md bg-brandSurface px-2 py-0.5 text-xs font-semibold text-mutedSlate ring-1 ring-brandBorder">{invitations.length} pending</span>}
        padded={false}
        className="mb-6"
      >
        {invitations.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-mutedSlate sm:px-6">
            No pending invitations. New nominations and defense assignments will appear here.
          </p>
        ) : (
          <ul className="divide-y divide-brandBorder/70">
            {invitations.map((invitation) => (
              <InvitationCard
                key={invitation.assignment_id}
                invitation={invitation}
                busy={responding && busyId === `invite-${invitation.assignment_id}`}
                canAccept={invitation.can_accept ?? registrationApproved}
                onRespond={onRespond}
              />
            ))}
          </ul>
        )}
      </Panel>
      </>}
      <Panel title={assignments ? 'My assignments' : 'Students'} padded={false} className="mb-6">
        <div className="border-b border-brandBorder p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            <div className="lg:col-span-2">
              <label htmlFor="student-search" className={labelClass}>Search</label>
              <div className="relative">
                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mutedSlate" aria-hidden />
                <input
                  id="student-search"
                  type="search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Student name, number, research title, group, or department"
                  className="rk-input !pl-9"
                  aria-label="Search assigned students"
                />
              </div>
            </div>
            <div>
              <label htmlFor="student-department" className={labelClass}>Department</label>
              <select id="student-department" value={department} onChange={(event) => updateParams({ department: event.target.value || null, page: 1 })} className={selectClass}>
                <option value="">All departments</option>
                {department && !departments.some((d) => d.name === department) ? <option value={department}>{department}</option> : null}
                {departments.map((d) => <option key={d.department_id} value={d.name}>{d.name}</option>)}
              </select>
            </div>
            {assignments ? <div>
              <label htmlFor="response" className={labelClass}>Response status</label>
              <select id="response" value={response} className={selectClass} onChange={e => updateParams({ response: e.target.value, page: 1 })}>
                {RESPONSE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div> : <div>
              <label htmlFor="student-status" className={labelClass}>Defense status</label>
              <select id="student-status" value={status} onChange={(event) => updateParams({ status: event.target.value || null, page: 1 })} className={selectClass}>
                {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>}
            <div>
              <label htmlFor="student-stage" className={labelClass}>Defense stage</label>
              <select id="student-stage" value={stage} onChange={(event) => updateParams({ stage: event.target.value || null, page: 1 })} className={selectClass}>
                {STAGE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            {!assignments && <><div>
              <label htmlFor="student-role" className={labelClass}>Your role</label>
              <select id="student-role" value={role} onChange={(event) => updateParams({ role: event.target.value || null, page: 1 })} className={selectClass}>
                {ROLE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="student-sort" className={labelClass}>Sort by</label>
              <select id="student-sort" value={sort} onChange={(event) => updateParams({ sort: event.target.value || null, page: 1 })} className={selectClass}>
                {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div></>}
            <div className="flex items-end gap-2">
              <span className="text-xs text-mutedSlate" aria-live="polite">
                {data ? `${data.count} record(s) found` : ''}{isFetching && !isLoading ? ' · refreshing…' : ''}
              </span>
              {hasFilters ? (
                <button type="button" onClick={resetFilters} className="rk-link inline-flex items-center gap-1 !text-xs">
                  <RefreshCw size={12} aria-hidden /> Reset filters
                </button>
              ) : null}
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-5">
          {isError ? (
            <Notice tone="error" title={assignments ? 'Assignments could not be loaded.' : 'Assigned students could not be loaded.'} message={workflowErrorText(error)} onRetry={() => void refetch()} />
          ) : isLoading ? (
            <div className="space-y-2" aria-label="Loading assigned students">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded-lg bg-brandSurface" aria-hidden="true" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <EmptyState
              title={hasFilters ? 'No matches for these filters' : assignments ? 'No assignments yet' : 'No assigned students yet'}
              description={hasFilters ? 'Try a different search term or clear the filters.' : 'Students you advise or panel will appear here once assignments are accepted.'}
              action={hasFilters ? <button type="button" onClick={resetFilters} className="rk-btn-secondary rk-btn-sm">Reset filters</button> : undefined}
            />
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="rk-table min-w-[820px]">
                  <thead>
                    <tr>
                      <th scope="col">Student</th>
                      <th scope="col">Research Title</th>
                      <th scope="col">Defense Status</th>
                      {assignments && <th scope="col">Response</th>}
                      <th scope="col">Your Role</th>
                      <th scope="col"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.key}>
                        <td>
                          <span className="block text-sm font-semibold text-ink">{row.student.name || row.lead_researcher || '—'}</span>
                          {row.student.email ? <span className="block text-xs text-mutedSlate">{row.student.email}</span> : null}
                        </td>
                        <td>
                          {row.canView ? <Link href={`/panel/students/${row.application_id}`} className="text-sm font-semibold text-brandNavy hover:underline">
                            {row.research_title || 'Untitled research'}
                          </Link> : row.research_title}
                          <span className="block text-xs text-mutedSlate">{row.stage_label} · {row.department || '—'}</span>
                        </td>
                        <td><StatusBadge status={row.status} /></td>
                        {assignments && <td><StatusBadge status={row.response} /></td>}
                        <td className="text-xs font-semibold text-ink">{row.role}</td>
                        <td>
                          {row.canView ? <Link href={`/panel/students/${row.application_id}`} className="rk-btn-secondary rk-btn-sm inline-flex items-center gap-1.5 whitespace-nowrap">
                            <Eye size={13} aria-hidden /> View details
                          </Link> : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <ul className="space-y-3 md:hidden">
                {rows.map((row) => (
                  <li key={row.key} className="rounded-xl border border-brandBorder bg-white p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-ink">{row.student.name || row.lead_researcher || 'Student'}</p>
                        <p className="text-xs text-mutedSlate">
                          {row.role} {assignments && <StatusBadge status={row.response} />}
                        </p>
                      </div>
                      <StatusBadge status={row.status} />
                    </div>
                    <p className="mt-2 text-sm font-semibold text-brandNavy">{row.research_title || 'Untitled research'}</p>
                    <p className="mt-0.5 text-xs text-mutedSlate">
                      {row.stage_label} · {row.department || '—'}
                    </p>
                    {row.canView ? <Link href={`/panel/students/${row.application_id}`} className="rk-btn-secondary rk-btn-sm mt-3 inline-flex items-center gap-1.5">
                      <Eye size={13} aria-hidden /> View details
                    </Link> : null}
                  </li>
                ))}
              </ul>

              <PaginationBar
                page={data?.page ?? page}
                totalPages={data?.total_pages ?? 1}
                total={data?.count ?? 0}
                pageSize={data?.page_size ?? pageSize}
                onPageChange={(next) => updateParams({ page: next })}
                onPageSizeChange={(size) => updateParams({ page_size: size, page: 1 })}
                itemLabel={assignments ? "assignments" : "students / groups"}
              />
            </>
          )}
        </div>
      </Panel>
    </DashboardShell>
  );
}

export default function AssignedStudentsPage() {
  return (
    <Suspense
      fallback={
        <DashboardShell sidebar={<PanelSidebar />} notificationsHref="/panel/notifications" dashboardHref="/panel" maxWidth="max-w-6xl">
          <PanelBreadcrumbs items={[{ label: 'Dashboard', href: '/panel' }, { label: 'Assigned Students' }]} />
          <DashboardHeader eyebrow="Panel / Adviser workspace" title="Assigned Students" subtitle="Manage and review students and research groups assigned to your panel." />
          <div className="space-y-2" aria-label="Loading assigned students">
            {[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-lg bg-white" aria-hidden="true" />)}
          </div>
        </DashboardShell>
      }
    >
      <AssignedStudentsInner />
    </Suspense>
  );
}
