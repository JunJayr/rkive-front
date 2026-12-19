'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'react-toastify';

import PanelSidebar from '@/components/common/panel/Sidebar';
import PanelBreadcrumbs from '@/components/common/panel/PanelBreadcrumbs';
import ManagePanelRoster from '@/components/common/workflow/ManagePanelRoster';
import { ActionSpinner, EmptyState, Notice, StatusBadge } from '@/components/common/Feedback';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Panel from '@/components/common/workflow/Panel';
import { formatDateTime, workflowErrorText } from '@/components/common/workflow/errors';
import {
  useGetPanelStudentDetailQuery,
  useUpdateProponentsMutation, type PanelStudentDetail,
} from '@/redux/features/authApiSlice';

function Field({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div>
      <dt className="text-[11px] font-bold uppercase tracking-wide text-mutedSlate">{label}</dt>
      <dd className="mt-0.5 text-sm font-semibold text-ink">{value === '' || value === null || value === undefined ? '—' : value}</dd>
    </div>
  );
}

function NameEditor({ detail }: { detail: PanelStudentDetail }) {
  const previous = detail.proponents.map(p => p.name);
  const [names, setNames] = useState(previous);
  const [save, { isLoading }] = useUpdateProponentsMutation();
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  if (!editing) return <button className="rk-btn-secondary mb-4" onClick={() => setEditing(true)}>Edit names</button>;
  return <form className="mb-5 space-y-3" onSubmit={async event => {
    event.preventDefault();
    try {
      await save({ id: detail.application.application_id, attempt: detail.research.attempt, names, previous_names: previous }).unwrap();
      toast.success('Proponent names saved. Updated forms are ready for resubmission.');
      setEditing(false);
    } catch (err) { setError(workflowErrorText(err)); }
  }}>
    {names.map((name, i) => <label className="rk-label block" key={i}>Proponent {i + 1}
      <input className="rk-input mt-1" required maxLength={255} value={name}
        onChange={e => setNames(names.map((n, j) => j === i ? e.target.value : n))} />
    </label>)}
    <p className="text-xs text-mutedSlate">Changes restart approvals for the nomination and unfinished defenses. Completed defenses stay unchanged.</p>
    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    <div className="flex flex-wrap gap-2">
      <button className="rk-btn-primary" disabled={isLoading || names.some(n => !n.trim()) || names.every((n,i) => n.trim() === previous[i])}>Save names</button>
      <button className="rk-btn-secondary" type="button" disabled={isLoading} onClick={() => { setEditing(false); setNames(previous); setError(''); }}>Cancel</button>
    </div>
  </form>;
}
export default function PanelStudentDetailPage() {
  const params = useParams();
  const applicationId = Number(params?.id);
  const validId = Number.isInteger(applicationId) && applicationId > 0;
  const { currentData: detail, isLoading, isError, error, refetch } = useGetPanelStudentDetailQuery(applicationId, { skip: !validId });
  const initial = /^group-(\d+)-(new|\d+)$/.exec(String(params?.id));
  const adviser = detail?.my_role.startsWith('adviser');

  return (
    <DashboardShell sidebar={<PanelSidebar />} notificationsHref="/panel/notifications" dashboardHref="/panel" maxWidth="max-w-6xl">
      <PanelBreadcrumbs
        items={[
          { label: 'Dashboard', href: '/panel' },
          { label: 'Assigned Students', href: '/panel/students' },
          { label: detail?.research.research_title || 'Student details' },
        ]}
      />
      <Link href="/panel/students" className="rk-link mb-4 inline-flex items-center gap-1.5 !text-xs">
        <ArrowLeft size={13} aria-hidden /> Back to assigned students
      </Link>

      {initial ? <ManagePanelRoster groupKey={`${initial[1]}:${initial[2]}`} /> : isLoading ? (
        <ActionSpinner label="Loading student details" />
      ) : isError || !detail ? (
        <Notice
          tone="error"
          title="Student record could not be loaded."
          message={isError ? workflowErrorText(error) : 'This student record is not available to your account.'}
          onRetry={isError ? () => void refetch() : undefined}
        />
      ) : (
        <>
          <DashboardHeader
            eyebrow={`${detail.research.stage_label} · ${detail.research.department || 'No department'}`}
            title={detail.research.research_title || 'Untitled research'}
            subtitle={`${detail.student.name || detail.research.lead_researcher || 'Student'} · Your role: ${adviser ? 'Adviser' : 'Panel'}`}
          >
            <StatusBadge status={detail.research.status} />
          </DashboardHeader>

          <div className="space-y-6">
            {adviser && detail.student.user_id && <ManagePanelRoster groupKey={`${detail.student.user_id}:${detail.nomination_id ?? 'new'}`} />}
            <Panel title="Research Information" description="Submitted defense application details for this stage." padded={false}>
              <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
                <Field label="Research title" value={detail.research.research_title} />
                <Field label="Lead researcher" value={detail.research.lead_researcher} />
                <Field label="Lead contact number" value={detail.research.lead_contactno} />
                <Field label="Defense stage" value={detail.research.stage_label} />
                <Field label="Application status" value={detail.research.status.replace(/_/g, ' ')} />
                <Field label="Attempt" value={detail.research.attempt} />
                <Field label="Submitted" value={formatDateTime(detail.research.submitted_at)} />
                <Field label="Approved" value={formatDateTime(detail.research.approved_at)} />
                <Field label="Defense date and time" value={detail.research.datetime_defense} />
                <Field label="Defense venue" value={detail.research.place_defense} />
                <Field label="Documenter" value={detail.research.documenter} />
                <Field label="Decision reason" value={detail.research.decision_reason} />
              </div>
            </Panel>

            <Panel title="Proponents" description="Research group members on this application." padded={false}>
              <div className="p-5 sm:p-6">
                {adviser && detail.research.status !== 'approved' && detail.proponents.length > 0 &&
                  <NameEditor key={JSON.stringify([detail.application.application_id, detail.research.attempt, detail.proponents])} detail={detail} />}
                {detail.proponents.length === 0 && detail.group_members.length === 0 ? (
                  <EmptyState title="No proponents listed" description="This application does not list proponent records." />
                ) : (
                  <ul className="divide-y divide-brandBorder/70 rounded-xl border border-brandBorder">
                    {detail.proponents.map((proponent, index) => (
                      <li key={`${proponent.name}-${index}`} className="flex flex-wrap items-center gap-2 px-4 py-3">
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-ink">{proponent.name || '—'}{proponent.is_lead ? ' · Lead' : ''}</span>
                          <span className="block text-xs text-mutedSlate">
                            {[proponent.email, proponent.student_number].filter(Boolean).join(' · ') || 'No contact details'}
                          </span>
                        </span>
                        {proponent.is_lead ? <StatusBadge status="approved" label="Lead" /> : null}
                      </li>
                    ))}
                    {detail.group_members.map((member) => (
                      <li key={member.user_id} className="flex flex-wrap items-center gap-2 px-4 py-3">
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-ink">{member.name}</span>
                          <span className="block text-xs text-mutedSlate">{member.email} · group account</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Panel>

            <Panel title="Defense History">
              <ol className="ml-2 space-y-6 border-l border-brandNavy-200 pl-5">
                {detail.defense_history.map(stage => (
                  <li key={stage.application_id} className="relative">
                    <span className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full bg-brandGold ring-4 ring-white" />
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="text-sm font-bold text-brandNavy">{stage.stage_label}</h3>
                      <StatusBadge status={stage.status} label={stage.approval_status_label} />
                    </div>
                    <p className="mt-2 break-words text-sm text-ink">{stage.schedule
                      ? `${stage.schedule.scheduling_status_label} · ${stage.schedule.date} · ${stage.schedule.start_time}–${stage.schedule.end_time} · ${stage.schedule.venue_or_link || 'Venue pending'}`
                      : 'Schedule and venue pending'}</p>
                    <details className="mt-2 rounded-lg border border-brandBorder px-4 py-3">
                      <summary className="cursor-pointer text-xs font-bold text-brandNavy">Approval details · Attempt {stage.attempt}</summary>
                      <ul className="mt-3 space-y-2 text-xs text-mutedSlate">
                        {[
                          ...(stage.approval_records ?? []),
                          ...(stage.approvals ?? []).map(vote => ({
                            record_id: `panel-${vote.approval_id}`, actor_name: vote.panelist, role: 'Panel',
                            action: vote.status, attempt: vote.attempt, created_at: vote.decided_at,
                            has_signature: vote.has_signature, comments: vote.reason || vote.comments,
                          })),
                        ].sort((a,b) => (a.created_at ?? '').localeCompare(b.created_at ?? '')).map(record => (
                          <li key={record.record_id}>
                            <strong>{record.actor_name || record.role}</strong> · {record.action.replace(/_/g, ' ')} · Attempt {record.attempt} · {formatDateTime(record.created_at)}
                            {record.has_signature && ' · Signed'} {record.comments}
                          </li>
                        ))}
                        {!stage.approval_records?.length && !stage.approvals?.length && <li>No approvals recorded yet.</li>}
                      </ul>
                    </details>
                  </li>
                ))}
              </ol>
            </Panel>
          </div>
        </>
      )}
    </DashboardShell>
  );
}
