'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Eye, ListChecks, PencilLine, Search } from 'lucide-react';

import PanelSidebar from '@/components/common/panel/Sidebar';
import PanelBreadcrumbs from '@/components/common/panel/PanelBreadcrumbs';
import PaginationBar from '@/components/common/panel/PaginationBar';
import { ActionSpinner, EmptyState, Notice, StatusBadge } from '@/components/common/Feedback';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Panel from '@/components/common/workflow/Panel';
import { formatDateTime, workflowErrorText } from '@/components/common/workflow/errors';
import { useGetPanelEvaluationsQuery } from '@/redux/features/authApiSlice';

const STAGE_OPTIONS = [
  { value: '', label: 'All stages' },
  { value: 'concept', label: 'Concept Defense' },
  { value: 'proposal', label: 'Proposal Defense' },
  { value: 'final', label: 'Final Defense' },
];

type Tab = 'pending' | 'completed';

export default function PanelEvaluationsPage() {
  const [tab, setTab] = useState<Tab>('pending');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [stage, setStage] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const shared = {
    ...(search ? { q: search } : {}),
    ...(stage ? { stage } : {}),
    page,
    page_size: pageSize,
  };
  const pendingQuery = useGetPanelEvaluationsQuery({ ...shared, tab: 'pending' }, { skip: tab !== 'pending' });
  const completedQuery = useGetPanelEvaluationsQuery({ ...shared, tab: 'completed' }, { skip: tab !== 'completed' });
  const active = tab === 'pending' ? pendingQuery : completedQuery;
  const { isLoading, isError, error, refetch } = active;
  const data = active.data;
  const hasFilters = Boolean(search || stage);

  const switchTab = (next: Tab) => {
    setTab(next);
    setPage(1);
  };

  const resetFilters = () => {
    setSearchInput('');
    setSearch('');
    setStage('');
    setPage(1);
  };

  return (
    <DashboardShell sidebar={<PanelSidebar />} notificationsHref="/panel/notifications" dashboardHref="/panel" maxWidth="max-w-6xl">
      <PanelBreadcrumbs items={[{ label: 'Dashboard', href: '/panel' }, { label: 'Evaluation and Results' }]} />
      <DashboardHeader
        eyebrow="Panel / Adviser workspace"
        title="Evaluation and Results"
        subtitle="Defenses awaiting your panel decision, and the evaluation decisions you have recorded."
      />

      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Evaluation records">
        {([
          { key: 'pending', label: 'Pending evaluations' },
          { key: 'completed', label: 'Completed evaluations' },
        ] as Array<{ key: Tab; label: string }>).map((option) => (
          <button
            key={option.key}
            type="button"
            role="tab"
            aria-selected={tab === option.key}
            onClick={() => switchTab(option.key)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ring-1 transition ${
              tab === option.key ? 'bg-brandNavy text-white ring-brandNavy' : 'bg-white text-ink ring-brandBorder hover:bg-brandSurface'
            }`}
          >
            <ListChecks size={13} aria-hidden /> {option.label}
          </button>
        ))}
      </div>

      <Panel
        title={tab === 'pending' ? 'Pending evaluations' : 'Completed evaluations'}
        description={tab === 'pending' ? 'Adviser-endorsed defenses where your panel decision is still required.' : 'Decisions you have recorded as a panelist.'}
        padded={false}
      >
        <div className="border-b border-brandBorder p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            <div className="lg:col-span-2">
              <label htmlFor="evaluation-search" className="rk-label">Search</label>
              <div className="relative">
                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mutedSlate" aria-hidden />
                <input
                  id="evaluation-search"
                  type="search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Research title or lead researcher"
                  className="rk-input !pl-9"
                  aria-label="Search evaluations"
                />
              </div>
            </div>
            <div>
              <label htmlFor="evaluation-stage" className="rk-label">Defense stage</label>
              <select id="evaluation-stage" value={stage} onChange={(event) => { setStage(event.target.value); setPage(1); }} className="rk-input">
                {STAGE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            {hasFilters ? (
              <div className="flex items-end">
                <button type="button" onClick={resetFilters} className="rk-link !text-xs">Reset filters</button>
              </div>
            ) : null}
          </div>
        </div>

        <div className="p-4 sm:p-5">
          {isError ? (
            <Notice tone="error" title="Evaluations could not be loaded." message={workflowErrorText(error)} onRetry={() => void refetch()} />
          ) : isLoading ? (
            <ActionSpinner label="Loading evaluations" />
          ) : !data?.results.length ? (
            <EmptyState
              title={tab === 'pending' ? (hasFilters ? 'No pending evaluations match these filters' : 'No pending evaluations') : (hasFilters ? 'No completed evaluations match these filters' : 'No completed evaluations yet')}
              description={tab === 'pending'
                ? 'Adviser-endorsed defenses assigned to you will appear here for your decision.'
                : 'Decisions you record will be kept here as your evaluation history.'}
              action={hasFilters ? <button type="button" onClick={resetFilters} className="rk-btn-secondary rk-btn-sm">Reset filters</button> : undefined}
            />
          ) : tab === 'pending' && data.tab === 'pending' ? (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="rk-table min-w-[760px]">
                  <thead>
                    <tr>
                      <th scope="col">Research Title</th>
                      <th scope="col">Student Group</th>
                      <th scope="col">Defense Type</th>
                      <th scope="col">Your Role</th>
                      <th scope="col">Next Defense</th>
                      <th scope="col">Evaluation Status</th>
                      <th scope="col"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.results.map((row) => (
                      <tr key={row.application_id}>
                        <td>
                          <Link href={`/panel/evaluations/${row.application_id}`} className="text-sm font-semibold text-brandNavy hover:underline">
                            {row.research_title || 'Untitled research'}
                          </Link>
                          <span className="block text-xs text-mutedSlate">{row.department || '—'}</span>
                        </td>
                        <td className="text-sm text-ink">{row.lead_researcher || '—'}</td>
                        <td className="text-sm text-ink">{row.stage_label}</td>
                        <td className="text-xs font-semibold text-ink">{row.position_label || '—'}</td>
                        <td className="whitespace-nowrap text-sm text-ink">
                          {row.next_defense ? `${row.next_defense.date ?? ''} ${row.next_defense.start_time ?? ''}` : '—'}
                        </td>
                        <td><StatusBadge status={row.status} label="Awaiting decision" /></td>
                        <td>
                          <Link href={`/panel/evaluations/${row.application_id}`} className="rk-btn-primary rk-btn-sm inline-flex items-center gap-1.5 whitespace-nowrap">
                            <PencilLine size={13} aria-hidden /> Continue evaluation
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="space-y-3 md:hidden">
                {data.results.map((row) => (
                  <li key={row.application_id} className="rounded-xl border border-brandBorder bg-white p-4">
                    <p className="text-sm font-bold text-ink">{row.research_title || 'Untitled research'}</p>
                    <p className="mt-0.5 text-xs text-mutedSlate">
                      {row.stage_label} · {row.lead_researcher || ''}
                      {row.next_defense ? ` · ${row.next_defense.date ?? ''}` : ''}
                    </p>
                    <Link href={`/panel/evaluations/${row.application_id}`} className="rk-btn-primary rk-btn-sm mt-3 inline-flex items-center gap-1.5">
                      <PencilLine size={13} aria-hidden /> Continue evaluation
                    </Link>
                  </li>
                ))}
              </ul>
              <PaginationBar page={data.page} totalPages={data.total_pages} total={data.count} pageSize={data.page_size} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} itemLabel="evaluations" />
            </>
          ) : tab === 'completed' && data?.tab === 'completed' ? (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="rk-table min-w-[760px]">
                  <thead>
                    <tr>
                      <th scope="col">Research Title</th>
                      <th scope="col">Student Group</th>
                      <th scope="col">Defense Type</th>
                      <th scope="col">Completion Date</th>
                      <th scope="col">Evaluation Status</th>
                      <th scope="col"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.results.map((row) => (
                      <tr key={row.evaluation_id}>
                        <td>
                          {row.application_id ? (
                            <Link href={`/panel/evaluations/${row.application_id}`} className="text-sm font-semibold text-brandNavy hover:underline">
                              {row.research_title || 'Untitled research'}
                            </Link>
                          ) : (
                            <span className="text-sm font-semibold text-ink">{row.research_title || 'Untitled research'}</span>
                          )}
                          <span className="block text-xs text-mutedSlate">{row.department || '—'}{row.has_signature ? ' · signature attached' : ''}</span>
                        </td>
                        <td className="text-sm text-ink">{row.lead_researcher || '—'}</td>
                        <td className="text-sm text-ink">{row.stage_label} · attempt {row.attempt}</td>
                        <td className="whitespace-nowrap text-sm text-ink">{formatDateTime(row.decided_at)}</td>
                        <td><StatusBadge status={row.decision} /></td>
                        <td>
                          {row.application_id ? (
                            <Link href={`/panel/evaluations/${row.application_id}`} className="rk-btn-secondary rk-btn-sm inline-flex items-center gap-1.5 whitespace-nowrap">
                              <Eye size={13} aria-hidden /> View evaluation
                            </Link>
                          ) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="space-y-3 md:hidden">
                {data.results.map((row) => (
                  <li key={row.evaluation_id} className="rounded-xl border border-brandBorder bg-white p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-ink">{row.research_title || 'Untitled research'}</p>
                      <StatusBadge status={row.decision} />
                    </div>
                    <p className="mt-0.5 text-xs text-mutedSlate">{row.stage_label} · decided {formatDateTime(row.decided_at)}</p>
                    {row.application_id ? (
                      <Link href={`/panel/evaluations/${row.application_id}`} className="rk-btn-secondary rk-btn-sm mt-3 inline-flex items-center gap-1.5">
                        <Eye size={13} aria-hidden /> View evaluation
                      </Link>
                    ) : null}
                  </li>
                ))}
              </ul>
              <PaginationBar page={data.page} totalPages={data.total_pages} total={data.count} pageSize={data.page_size} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} itemLabel="evaluations" />
            </>
          ) : (
            <ActionSpinner label="Loading evaluations" />
          )}
        </div>
      </Panel>
    </DashboardShell>
  );
}
