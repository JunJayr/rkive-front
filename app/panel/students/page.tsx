'use client';

import Link from 'next/link';
import StudentDrawer from '@/components/common/faculty/StudentDrawer';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useAppSelector } from '@/redux/hooks';
import { RefreshCw, Search } from 'lucide-react';
import { openRecord, RecordDetails } from '@/components/common/workflow/RecordDetails';

import PanelSidebar from '@/components/common/panel/Sidebar';
import PaginationBar from '@/components/common/panel/PaginationBar';
import { EmptyState, Notice, StatusBadge } from '@/components/common/Feedback';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import FilterToggle from '@/components/common/workflow/FilterToggle';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Panel from '@/components/common/workflow/Panel';
import { workflowErrorText } from '@/components/common/workflow/errors';
import {
  useGetDepartmentsQuery,
  useGetPanelStudentsQuery,
  type PanelListParams,
} from '@/redux/features/authApiSlice';

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'active', label: 'Active groups' },
  { value: 'awaiting_submission', label: 'Awaiting Nomination' },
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
  { value: 'panel_nomination', label: 'Panel Nomination' },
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
  const { facultyId, id } = useParams<{ facultyId?: string; id?: string }>();
  const [selected, setSelected] = useState<string>();
  const active = selected ?? id;
  const dean = useAppSelector(state => state.auth.roles.includes('dean'));
  const showDepartments = !facultyId || dean;
  const base = facultyId ? `/faculty/directory/${encodeURIComponent(facultyId)}` : '/faculty/students';
  const router = useRouter();
  const searchParams = useSearchParams();
  const tab = facultyId && searchParams.get('tab') === 'completed' ? 'completed' : 'active';
  const getParam = (name: string, fallback = '') => searchParams.get(name) || fallback;

  const q = getParam('q');
  const department = showDepartments ? getParam('department') : '';
  const status = getParam('status');
  const stage = getParam('stage');
  const role = getParam('role');
  const sort = getParam('sort');
  const page = Math.max(1, Number(getParam('page', '1')) || 1);
  const pageSize = [10, 25, 50].includes(Number(getParam('page_size', '10'))) ? Number(getParam('page_size', '10')) : 10;

  const [searchInput, setSearchInput] = useState(q);
  const [expanded, setExpanded] = useState(false);
  const { data: departments = [] } = useGetDepartmentsQuery(undefined, { skip: !showDepartments });

  const updateParams = (updates: Record<string, string | number | null>) => {
    const next = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === '' || value === undefined) next.delete(key);
      else next.set(key, String(value));
    });
    const qs = next.toString();
    router.replace(qs ? `${base}?${qs}` : base, { scroll: false });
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
    ...(facultyId ? { facultyId, tab } : {}),
    ...(q ? { q } : {}),
    ...(department ? { department } : {}),
    ...(status ? { status } : {}),
    ...(stage ? { stage } : {}),
    ...(role ? { role } : {}),
    ...(sort ? { sort } : {}),
    page,
    page_size: pageSize,
  }), [facultyId, tab, q, department, status, stage, role, sort, page, pageSize]);

  const { currentData: data, isFetching, isError, error, refetch } = useGetPanelStudentsQuery(queryParams, { refetchOnMountOrArgChange: true });
  const isLoading = !data && isFetching;
  const rows = data?.results ?? [];
  const hasFilters = Boolean(q || department || status || stage || role || sort);

  const resetFilters = () => {
    setSearchInput('');
    router.replace(base + (tab === 'completed' ? '?tab=completed' : ''), { scroll: false });
  };

  const selectClass = 'rk-input';
  const labelClass = 'block text-xs font-bold text-mutedSlate mb-1';

  return (
    <DashboardShell sidebar={<PanelSidebar />} notificationsHref="/faculty/notifications" dashboardHref="/faculty/dashboard">
      {facultyId && <Link className="rk-btn-secondary rk-btn-sm mb-4" href="/faculty/directory">← Back to Faculty Directory</Link>}
      <DashboardHeader title={facultyId ? data?.faculty?.name || 'Assigned research groups' : 'Assigned Students'}
        subtitle={facultyId ? [data?.faculty?.department, 'Assigned research groups'].filter(Boolean).join(' · ') : undefined} />
      <Panel padded={false} className="mb-6">
        {facultyId && <div className="flex gap-6 border-b border-brandBorder px-5">
          {(['active', 'completed'] as const).map(value => <button key={value} aria-pressed={tab === value}
            className="border-b-2 border-transparent py-4 text-sm font-semibold text-mutedSlate aria-pressed:border-brandGold aria-pressed:text-brandNavy"
            onClick={() => updateParams({ tab: value, status: null, page: 1 })}>
            {value === 'active' ? 'Active groups' : 'Completed groups'} {data && `(${value === 'active' ? data.stats.active_research_groups : data.stats.completed_defenses})`}
          </button>)}
        </div>}
        <div className="border-b border-brandBorder p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-[1_1_14rem]">
              <div className="relative">
                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mutedSlate" aria-hidden />
                <input
                  id="student-search"
                  type="search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Search by student, number, title or department"
                  className="rk-input !pl-9"
                  aria-label="Search assigned students"
                />
              </div>
            </div>
            <FilterToggle expanded={expanded} toggle={() => setExpanded(!expanded)} controls="student-filters"
              count={[department, status, stage, role, sort].filter(Boolean).length} />
          </div>
          <div id="student-filters" hidden={!expanded}>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {showDepartments && <div>
              <label htmlFor="student-department" className={labelClass}>Department</label>
              <select id="student-department" value={department} onChange={(event) => updateParams({ department: event.target.value || null, page: 1 })} className={selectClass}>
                <option value="">All departments</option>
                {department && !departments.some((d) => d.name === department) ? <option value={department}>{department}</option> : null}
                {departments.map((d) => <option key={d.department_id} value={d.name}>{d.name}</option>)}
              </select>
            </div>}
            <div>
              <label htmlFor="student-status" className={labelClass}>Defense status</label>
              <select id="student-status" value={status} onChange={(event) => updateParams({ status: event.target.value || null, page: 1 })} className={selectClass}>
                {STATUS_OPTIONS.filter(o => !facultyId || o.value !== 'active').map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="student-stage" className={labelClass}>Defense stage</label>
              <select id="student-stage" value={stage} onChange={(event) => updateParams({ stage: event.target.value || null, page: 1 })} className={selectClass}>
                {STAGE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="student-role" className={labelClass}>{facultyId ? 'Faculty role' : 'Your role'}</label>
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
          </div>
          </div>
            <div className="mt-3 flex items-center justify-between gap-2">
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

        <div className="p-4 sm:p-5">
          {isError ? (
            <Notice tone="error" title={'Assigned students could not be loaded.'} message={workflowErrorText(error)} onRetry={() => void refetch()} />
          ) : isLoading ? (
            <div className="space-y-2" aria-label="Loading assigned students">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded-lg bg-brandSurface" aria-hidden="true" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <EmptyState
              title={hasFilters ? 'No matches for these filters' : facultyId ? `No ${tab} research groups` : 'No assigned students yet'}
              description={hasFilters ? 'Try a different search term or clear the filters.' : facultyId ? 'There are no groups to display in this view.' : 'Students you advise or panel will appear here once assignments are accepted.'}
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
                      <th scope="col">{facultyId ? 'Faculty role' : 'Your Role'}</th>
                      <th scope="col"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.id} className="rk-record" onClick={openRecord}>
                        <td>
                          <span className="block text-sm font-semibold text-ink">{row.student.name || row.lead_researcher || '—'}</span>
                          {row.student.email ? <span className="block text-xs text-mutedSlate">{row.student.email}</span> : null}
                        </td>
                        <td>
                          <button aria-haspopup="dialog" onClick={() => setSelected(String(row.id))} className="text-left text-sm font-semibold text-brandNavy hover:text-blue-700">
                            {row.research_title || 'Untitled research'}
                          </button>
                          <span className="block text-xs text-mutedSlate">{row.stage_label} · {row.department || '—'}</span>
                        </td>
                        <td><StatusBadge status={row.status} label={row.status === 'awaiting_submission' ? 'Awaiting Nomination' : undefined} /></td>
                        <td className="text-xs font-semibold text-ink">{row.my_role_label || 'Panel'}</td>
                        <td>
                          <RecordDetails title={row.research_title || row.student.name} onOpen={() => setSelected(String(row.id))} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <ul className="space-y-3 md:hidden">
                {rows.map((row) => (
                  <li key={row.id} onClick={openRecord} className="rk-record rounded-xl border border-brandBorder bg-white p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-ink">{row.student.name || row.lead_researcher || 'Student'}</p>
                        <p className="text-xs text-mutedSlate">
                          {row.my_role_label || 'Panel'}
                        </p>
                      </div>
                      <StatusBadge status={row.status} label={row.status === 'awaiting_submission' ? 'Awaiting Nomination' : undefined} />
                    </div>
                    <p className="mt-2 text-sm font-semibold text-brandNavy">{row.research_title || 'Untitled research'}</p>
                    <p className="mt-0.5 text-xs text-mutedSlate">
                      {row.stage_label} · {row.department || '—'}
                    </p>
                    <div className="mt-3"><RecordDetails title={row.research_title || row.student.name} onOpen={() => setSelected(String(row.id))} /></div>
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
                itemLabel="research groups"
              />
            </>
          )}
        </div>
      </Panel>
      {active && <StudentDrawer key={active} id={active} facultyId={facultyId}
        close={() => id ? updateParams({}) : setSelected(undefined)} />}
    </DashboardShell>
  );
}

export default function AssignedStudentsPage() {
  return (
    <Suspense
      fallback={
        <DashboardShell sidebar={<PanelSidebar />} notificationsHref="/faculty/notifications" dashboardHref="/faculty/dashboard">
          <DashboardHeader title="Assigned Students" />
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
