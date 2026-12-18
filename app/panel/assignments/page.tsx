'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Eye, Mail, Search } from 'lucide-react';

import PanelSidebar from '@/components/common/panel/Sidebar';
import PanelBreadcrumbs from '@/components/common/panel/PanelBreadcrumbs';
import InvitationCard from '@/components/common/panel/InvitationCard';
import PaginationBar from '@/components/common/panel/PaginationBar';
import { ActionSpinner, EmptyState, Notice, StatusBadge } from '@/components/common/Feedback';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Panel from '@/components/common/workflow/Panel';
import { formatDateTime, workflowErrorText } from '@/components/common/workflow/errors';
import {
  useGetDepartmentsQuery,
  useGetMyPanelAssignmentsQuery,
  useGetPanelInvitationsQuery,
  useGetPanelRegistrationQuery,
  useRespondAssignmentMutation,
  type PanelInvitation,
} from '@/redux/features/authApiSlice';

const STAGE_OPTIONS = [
  { value: '', label: 'All stages' },
  { value: 'concept', label: 'Concept Defense' },
  { value: 'proposal', label: 'Proposal Defense' },
  { value: 'final', label: 'Final Defense' },
];

const RESPONSE_OPTIONS = [
  { value: '', label: 'All responses' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'pending', label: 'Pending response' },
  { value: 'declined', label: 'Declined' },
];

export default function PanelAssignmentsPage() {
  const { data: invitations = [], refetch: refetchInvitations } = useGetPanelInvitationsQuery(undefined, { refetchOnMountOrArgChange: true, pollingInterval: 30000 });
  const { data: panelRegistration } = useGetPanelRegistrationQuery(undefined, { refetchOnMountOrArgChange: true });
  const [respondAssignment, { isLoading: responding }] = useRespondAssignmentMutation();
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const registrationApproved = panelRegistration?.eligible ?? panelRegistration?.status === 'approved';

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [stage, setStage] = useState('');
  const [response, setResponse] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const { data: departments = [] } = useGetDepartmentsQuery();

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isError, error, refetch } = useGetMyPanelAssignmentsQuery({
    ...(search ? { q: search } : {}),
    ...(department ? { department } : {}),
    ...(stage ? { stage } : {}),
    ...(response ? { response } : {}),
    page,
    page_size: pageSize,
  });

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

  const hasFilters = Boolean(search || department || stage || response);
  const resetFilters = () => {
    setSearchInput('');
    setSearch('');
    setDepartment('');
    setStage('');
    setResponse('');
    setPage(1);
  };

  return (
    <DashboardShell sidebar={<PanelSidebar />} notificationsHref="/panel/notifications" dashboardHref="/panel" maxWidth="max-w-6xl">
      <PanelBreadcrumbs items={[{ label: 'Dashboard', href: '/panel' }, { label: 'Panel Assignments' }]} />
      <DashboardHeader
        eyebrow="Panel / Adviser workspace"
        title="Panel Assignments"
        subtitle="Research projects and defense assignments associated with your panel role."
      />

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

      <Panel title="My assignments" description="Assignments recorded for your faculty account, including pending responses." padded={false}>
        <div className="border-b border-brandBorder p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            <div className="lg:col-span-2">
              <label htmlFor="assignment-search" className="rk-label">Search</label>
              <div className="relative">
                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mutedSlate" aria-hidden />
                <input
                  id="assignment-search"
                  type="search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Research title, lead researcher, or department"
                  className="rk-input !pl-9"
                  aria-label="Search panel assignments"
                />
              </div>
            </div>
            <div>
              <label htmlFor="assignment-department" className="rk-label">Department</label>
              <select id="assignment-department" value={department} onChange={(event) => { setDepartment(event.target.value); setPage(1); }} className="rk-input">
                <option value="">All departments</option>
                {department && !departments.some((d) => d.name === department) ? <option value={department}>{department}</option> : null}
                {departments.map((d) => <option key={d.department_id} value={d.name}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="assignment-response" className="rk-label">Response status</label>
              <select id="assignment-response" value={response} onChange={(event) => { setResponse(event.target.value); setPage(1); }} className="rk-input">
                {RESPONSE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="assignment-stage" className="rk-label">Defense stage</label>
              <select id="assignment-stage" value={stage} onChange={(event) => { setStage(event.target.value); setPage(1); }} className="rk-input">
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
            <Notice tone="error" title="Assignments could not be loaded." message={workflowErrorText(error)} onRetry={() => void refetch()} />
          ) : isLoading ? (
            <ActionSpinner label="Loading assignments" />
          ) : !data?.results.length ? (
            <EmptyState
              title={hasFilters ? 'No assignments match these filters' : 'No assignments yet'}
              description={hasFilters ? 'Try a different search or clear the filters.' : 'Accepted invitations and adviser assignments will appear here.'}
              action={hasFilters ? <button type="button" onClick={resetFilters} className="rk-btn-secondary rk-btn-sm">Reset filters</button> : undefined}
            />
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="rk-table min-w-[820px]">
                  <thead>
                    <tr>
                      <th scope="col">Research Title</th>
                      <th scope="col">Research Group</th>
                      <th scope="col">Assigned Role</th>
                      <th scope="col">Stage / Department</th>
                      <th scope="col">Schedule</th>
                      <th scope="col">Status</th>
                      <th scope="col"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.results.map((row) => (
                      <tr key={row.assignment_id}>
                        <td>
                          {row.application_id ? (
                            <Link href={`/panel/students/${row.application_id}`} className="text-sm font-semibold text-brandNavy hover:underline">
                              {row.research_title || 'Untitled research'}
                            </Link>
                          ) : (
                            <span className="text-sm font-semibold text-ink">{row.research_title || 'Untitled research'}</span>
                          )}
                        </td>
                        <td className="text-xs text-mutedSlate">
                          {row.lead_researcher || '—'}
                          {row.group_members.length > 1 ? <span className="block">+ {row.group_members.length - 1} member(s)</span> : null}
                        </td>
                        <td className="text-sm font-semibold text-ink">{row.position_label}</td>
                        <td className="text-sm text-ink">
                          {row.stage_label}
                          <span className="block text-xs text-mutedSlate">{row.department || '—'}</span>
                        </td>
                        <td className="whitespace-nowrap text-sm text-ink">
                          {row.next_defense ? (
                            <>
                              {formatDateTime(row.next_defense.date ? `${row.next_defense.date}T${row.next_defense.start_time ?? '00:00'}` : null)}
                              <span className="block text-xs text-mutedSlate">{row.next_defense.venue_or_link || row.next_defense.status}</span>
                            </>
                          ) : '—'}
                        </td>
                        <td>
                          <StatusBadge status={row.response} label={row.response === 'accepted' ? 'Accepted' : row.response === 'declined' ? 'Declined' : 'Pending'} />
                          <span className="mt-0.5 block text-[11px] text-mutedSlate">Application: {row.application_status.replace(/_/g, ' ')}</span>
                        </td>
                        <td>
                          {row.application_id ? (
                            <Link href={`/panel/students/${row.application_id}`} className="rk-btn-secondary rk-btn-sm inline-flex items-center gap-1.5 whitespace-nowrap">
                              <Eye size={13} aria-hidden /> View details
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
                  <li key={row.assignment_id} className="rounded-xl border border-brandBorder bg-white p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-ink">{row.research_title || 'Untitled research'}</p>
                      <StatusBadge status={row.response} label={row.response} />
                    </div>
                    <p className="mt-1 text-xs text-mutedSlate">
                      {row.position_label} · {row.stage_label} · {row.department || '—'}
                      {row.next_defense ? ` · ${row.next_defense.date ?? ''} ${row.next_defense.start_time ?? ''}` : ''}
                    </p>
                    {row.application_id ? (
                      <Link href={`/panel/students/${row.application_id}`} className="rk-btn-secondary rk-btn-sm mt-3 inline-flex items-center gap-1.5">
                        <Eye size={13} aria-hidden /> View details
                      </Link>
                    ) : null}
                  </li>
                ))}
              </ul>

              <PaginationBar
                page={data.page}
                totalPages={data.total_pages}
                total={data.count}
                pageSize={data.page_size}
                onPageChange={setPage}
                onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
                itemLabel="assignments"
              />
            </>
          )}
        </div>
      </Panel>
    </DashboardShell>
  );
}
