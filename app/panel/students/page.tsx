'use client';

import Link from 'next/link';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { CalendarDays, CheckCircle2, ClipboardList, Eye, RefreshCw, Search, Users } from 'lucide-react';

import PanelSidebar from '@/components/common/panel/Sidebar';
import PanelBreadcrumbs from '@/components/common/panel/PanelBreadcrumbs';
import PaginationBar from '@/components/common/panel/PaginationBar';
import { EmptyState, Notice, StatusBadge } from '@/components/common/Feedback';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import ManagePanelRoster from '@/components/common/workflow/ManagePanelRoster';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Panel from '@/components/common/workflow/Panel';
import StatCard from '@/components/common/workflow/StatCard';
import { formatDateTime, workflowErrorText } from '@/components/common/workflow/errors';
import {
  useGetDepartmentsQuery,
  useGetPanelStudentsQuery,
  type PanelListParams,
} from '@/redux/features/authApiSlice';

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
  { value: 'adviser', label: 'Groups I advise' },
  { value: 'panelist', label: 'Groups I panel' },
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

  const { data, isLoading, isFetching, isError, error, refetch } = useGetPanelStudentsQuery(queryParams);
  const rows = data?.results ?? [];
  const stats = data?.stats;
  const hasFilters = Boolean(q || department || status || stage || role || sort);

  const resetFilters = () => {
    setSearchInput('');
    router.replace('/panel/students', { scroll: false });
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

      <ManagePanelRoster />
      <Panel title="Students" description="Search and filter across all students and groups assigned to you. Results are paginated by the server." padded={false} className="mb-6">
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
            <div>
              <label htmlFor="student-status" className={labelClass}>Defense status</label>
              <select id="student-status" value={status} onChange={(event) => updateParams({ status: event.target.value || null, page: 1 })} className={selectClass}>
                {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="student-stage" className={labelClass}>Defense stage</label>
              <select id="student-stage" value={stage} onChange={(event) => updateParams({ stage: event.target.value || null, page: 1 })} className={selectClass}>
                {STAGE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div>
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
            </div>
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
            <Notice tone="error" title="Assigned students could not be loaded." message={workflowErrorText(error)} onRetry={() => void refetch()} />
          ) : isLoading ? (
            <div className="space-y-2" aria-label="Loading assigned students">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded-lg bg-brandSurface" aria-hidden="true" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <EmptyState
              title={hasFilters ? 'No students match these filters' : 'No assigned students yet'}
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
                      <th scope="col">Student Number</th>
                      <th scope="col">Research Title</th>
                      <th scope="col">Group</th>
                      <th scope="col">Defense Status</th>
                      <th scope="col">Next Defense</th>
                      <th scope="col">Your Role</th>
                      <th scope="col"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.application_id}>
                        <td>
                          <span className="block text-sm font-semibold text-ink">{row.student.name || row.lead_researcher || '—'}</span>
                          {row.student.email ? <span className="block text-xs text-mutedSlate">{row.student.email}</span> : null}
                        </td>
                        <td className="text-sm text-ink">{row.student.student_number || '—'}</td>
                        <td>
                          <Link href={`/panel/students/${row.application_id}`} className="text-sm font-semibold text-brandNavy hover:underline">
                            {row.research_title || 'Untitled research'}
                          </Link>
                          <span className="block text-xs text-mutedSlate">{row.stage_label} · {row.department || '—'}</span>
                        </td>
                        <td className="max-w-[180px] truncate text-xs text-mutedSlate" title={row.group_members.join(', ')}>
                          {row.group_members.length ? row.group_members.join(', ') : '—'}
                        </td>
                        <td><StatusBadge status={row.status} /></td>
                        <td className="whitespace-nowrap text-sm text-ink">
                          {row.next_defense ? (
                            <>
                              {formatDateTime(row.next_defense.date ? `${row.next_defense.date}T${row.next_defense.start_time ?? '00:00'}` : null)}
                              <span className="block text-xs text-mutedSlate">{row.next_defense.venue_or_link || row.next_defense.status}</span>
                            </>
                          ) : '—'}
                        </td>
                        <td className="text-xs font-semibold text-ink">{row.my_role_label || '—'}</td>
                        <td>
                          <Link href={`/panel/students/${row.application_id}`} className="rk-btn-secondary rk-btn-sm inline-flex items-center gap-1.5 whitespace-nowrap">
                            <Eye size={13} aria-hidden /> View details
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <ul className="space-y-3 md:hidden">
                {rows.map((row) => (
                  <li key={row.application_id} className="rounded-xl border border-brandBorder bg-white p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-ink">{row.student.name || row.lead_researcher || 'Student'}</p>
                        <p className="text-xs text-mutedSlate">
                          {row.student.student_number ? `${row.student.student_number} · ` : ''}{row.my_role_label}
                        </p>
                      </div>
                      <StatusBadge status={row.status} />
                    </div>
                    <p className="mt-2 text-sm font-semibold text-brandNavy">{row.research_title || 'Untitled research'}</p>
                    <p className="mt-0.5 text-xs text-mutedSlate">
                      {row.stage_label} · {row.department || '—'}
                      {row.next_defense ? ` · Next: ${row.next_defense.date ?? ''} ${row.next_defense.start_time ?? ''}` : ''}
                    </p>
                    <Link href={`/panel/students/${row.application_id}`} className="rk-btn-secondary rk-btn-sm mt-3 inline-flex items-center gap-1.5">
                      <Eye size={13} aria-hidden /> View details
                    </Link>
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
                itemLabel="students / groups"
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
