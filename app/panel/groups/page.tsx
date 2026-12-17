'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { FiSearch, FiUsers } from 'react-icons/fi';

import PanelSidebar from '@/components/common/panel/Sidebar';
import { ActionSpinner, EmptyState, Notice, StatusBadge } from '@/components/common/Feedback';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Panel from '@/components/common/workflow/Panel';
import { useGetMyGroupsQuery } from '@/redux/features/authApiSlice';
import { workflowErrorText } from '@/components/common/workflow/errors';

interface GroupEntry {
  kind: string;
  application_id: number | null;
  nomination_id: number | null;
  assignment_id?: number;
  research_title: string;
  lead_researcher: string;
  department: string;
  stage: string;
  status: string;
  group_members: string[];
  registration_status?: string;
  position_label?: string;
  invitation_status?: string;
  pending_requirements: string[];
}

interface PagedGroups {
  results: GroupEntry[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

const STAGE_FILTERS = [
  { value: '', label: 'All stages' },
  { value: 'panel_nomination', label: 'Panel Nomination' },
  { value: 'concept', label: 'Concept Defense' },
  { value: 'proposal', label: 'Proposal Defense' },
  { value: 'final', label: 'Final Defense' },
];

function groupHref(entry: GroupEntry): string {
  if (entry.stage === 'panel_nomination') {
    return entry.nomination_id ? `/user/panel-nomination?nomination_id=${entry.nomination_id}` : '/panel';
  }
  return `/user/defense-application/${entry.stage}`;
}

function Pager({
  paged,
  onPage,
  label,
}: {
  paged?: PagedGroups;
  onPage: (page: number) => void;
  label: string;
}) {
  if (!paged || paged.total_pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between gap-3 text-xs text-mutedSlate">
      <span>{label}: page {paged.page} of {paged.total_pages} · {paged.total} group(s)</span>
      <div className="flex gap-2">
        <button
          type="button"
          className="rk-button-secondary !px-3 !py-1.5 disabled:opacity-50"
          disabled={paged.page <= 1}
          onClick={() => onPage(paged.page - 1)}
        >
          Previous
        </button>
        <button
          type="button"
          className="rk-button-secondary !px-3 !py-1.5 disabled:opacity-50"
          disabled={paged.page >= paged.total_pages}
          onClick={() => onPage(paged.page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}

function GroupsTable({
  paged,
  emptyTitle,
  emptyDescription,
  showPosition,
}: {
  paged?: PagedGroups;
  emptyTitle: string;
  emptyDescription: string;
  showPosition?: boolean;
}) {
  if (!paged?.results.length) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }
  return (
    <div className="overflow-x-auto">
      <table className="rk-table min-w-[760px]">
        <thead>
          <tr>
            <th>Research title</th>
            <th>Group members</th>
            <th>Department</th>
            {showPosition ? <th>Your position</th> : null}
            <th>Stage</th>
            <th>Status</th>
            <th>Pending requirements</th>
          </tr>
        </thead>
        <tbody>
          {paged.results.map((entry) => (
            <tr key={`${entry.kind}-${entry.application_id ?? entry.nomination_id}-${entry.assignment_id ?? entry.position_label ?? ''}`}>
              <td>
                <Link href={groupHref(entry)} className="font-semibold text-brandNavy hover:underline">
                  {entry.research_title || 'Untitled research'}
                </Link>
                {entry.lead_researcher ? (
                  <span className="block text-xs text-mutedSlate">Lead: {entry.lead_researcher}</span>
                ) : null}
              </td>
              <td className="text-xs">
                {entry.group_members?.length ? entry.group_members.join(', ') : '—'}
              </td>
              <td className="text-sm">{entry.department || '—'}</td>
              {showPosition ? <td className="text-sm">{entry.position_label || entry.invitation_status || '—'}</td> : null}
              <td className="text-sm capitalize">{entry.stage.replace(/_/g, ' ')}</td>
              <td><StatusBadge status={entry.status} /></td>
              <td className="text-xs text-mutedSlate">
                {entry.pending_requirements?.length ? entry.pending_requirements.join('; ') : '—'}
                {entry.registration_status ? (
                  <span className="block">Registration: <span className="font-semibold text-ink capitalize">{entry.registration_status}</span></span>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function MyGroupsPage() {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [stage, setStage] = useState('');
  const [advisingPage, setAdvisingPage] = useState(1);
  const [panelistPage, setPanelistPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setAdvisingPage(1);
      setPanelistPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isError, error, refetch } = useGetMyGroupsQuery({
    q: search || undefined,
    stage: stage || undefined,
    advisingPage,
    panelistPage,
    pageSize: 10,
  });

  const hasFilters = Boolean(search || stage);

  return (
    <DashboardShell sidebar={<PanelSidebar />} notificationsHref="/panel#notifications" dashboardHref="/panel" maxWidth="max-w-6xl">
      <DashboardHeader
        eyebrow="Panel / Adviser workspace"
        title="My Groups"
        subtitle="Groups you advise and groups where you serve as an accepted panelist are listed separately — the same group appears in both only when you genuinely hold both roles on different groups."
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-[1fr_220px]">
        <label className="block">
          <span className="rk-label">Search groups</span>
          <div className="relative">
            <FiSearch size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-mutedSlate" aria-hidden="true" />
            <input
              className="rk-input !pl-10"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Research title, lead researcher, or member name"
              aria-label="Search my groups"
            />
          </div>
        </label>
        <label className="block">
          <span className="rk-label">Defense stage</span>
          <select
            className="rk-input"
            value={stage}
            onChange={(event) => {
              setStage(event.target.value);
              setAdvisingPage(1);
              setPanelistPage(1);
            }}
          >
            {STAGE_FILTERS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
      </div>

      {isError ? (
        <div className="mb-6">
          <Notice
            tone="error"
            title="My Groups could not be loaded."
            message={workflowErrorText(error)}
            onRetry={() => void refetch()}
          />
        </div>
      ) : isLoading ? (
        <ActionSpinner label="Loading your groups" />
      ) : (
        <div className="space-y-6">
          <Panel
            title="Groups I Advise"
            description="Groups that officially assigned you as Research Adviser."
            padded={false}
          >
            <div className="p-5 sm:p-6">
              <GroupsTable
                paged={data?.advising}
                emptyTitle={hasFilters ? 'No advising groups match these filters.' : 'No groups assigned to you as Adviser yet.'}
                emptyDescription={hasFilters ? 'Try a different search or stage.' : 'When a student selects you as their assigned Adviser, their group will appear here.'}
              />
              <Pager paged={data?.advising} label="Advising" onPage={setAdvisingPage} />
            </div>
          </Panel>

          <Panel
            title="Groups Where I Am a Panelist"
            description="Groups where you accepted a panel invitation. Pending invitations stay on your dashboard until you accept."
            padded={false}
          >
            <div className="p-5 sm:p-6">
              <GroupsTable
                paged={data?.panelist}
                emptyTitle={hasFilters ? 'No panelist groups match these filters.' : 'No accepted panel assignments yet.'}
                emptyDescription={hasFilters ? 'Try a different search or stage.' : 'Accepted panel invitations will appear here once you accept them on your dashboard.'}
                showPosition
              />
              <Pager paged={data?.panelist} label="Panelist" onPage={setPanelistPage} />
            </div>
          </Panel>

          <p className="flex items-center gap-1.5 text-xs text-mutedSlate">
            <FiUsers size={13} aria-hidden /> Adviser and panelist responsibilities are tracked independently — serving as panelist for one group never makes you its adviser.
          </p>
        </div>
      )}
    </DashboardShell>
  );
}
