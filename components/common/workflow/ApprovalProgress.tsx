'use client';

import { useEffect, useState } from 'react';
import { FiCheck, FiCheckCircle, FiClock, FiPenTool, FiShield, FiUserCheck, FiUsers, FiX } from 'react-icons/fi';

import { StatusBadge } from '@/components/common/Feedback';
import {
  useLazyGetApprovalRecordSignatureQuery,
  useLazyGetApprovalSignatureQuery,
  useLazyGetFinalApprovalSignatureQuery,
  type ApprovalChainRecord,
  type WorkflowApplication,
} from '@/redux/features/authApiSlice';
import { formatDateTime, workflowErrorText } from './errors';

const ACTION_LABELS: Record<string, string> = {
  adviser_endorsed: 'Adviser endorsed',
  adviser_returned: 'Adviser returned',
  dh_recommended: 'Department Head recommended approval',
  dh_returned: 'Department Head returned',
  dean_approved: 'Dean final approval',
  dean_returned: 'Dean returned',
};

function SignatureImageButton({ load, alt }: { load: () => Promise<Blob>; alt: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const toggle = async () => {
    if (url) { setUrl(null); return; }
    setLoading(true);
    setLoadError(null);
    try {
      const blob = await load();
      setUrl(URL.createObjectURL(blob));
    } catch (error) {
      setLoadError(workflowErrorText(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button type="button" onClick={() => void toggle()} disabled={loading} className="text-xs font-bold text-[#142F63] hover:underline disabled:opacity-50">
        {loading ? 'Loading signature…' : url ? 'Hide signature' : 'View signature'}
      </button>
      {loadError ? <span className="text-xs text-rose-700">{loadError}</span> : null}
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={alt} className="max-h-20 rounded-lg border border-slate-200 bg-white object-contain p-1" />
      ) : null}
    </span>
  );
}

function SignatureViewer({ approvalId }: { approvalId: number }) {
  const [fetchSignature] = useLazyGetApprovalSignatureQuery();
  return (
    <SignatureImageButton
      alt="Panelist e-signature"
      load={() => fetchSignature(approvalId).unwrap()}
    />
  );
}

function ApprovalRecordSignatureViewer({ applicationId, recordId }: { applicationId: number; recordId: number }) {
  const [fetchSignature] = useLazyGetApprovalRecordSignatureQuery();
  return (
    <SignatureImageButton
      alt="Approval record e-signature"
      load={() => fetchSignature({ applicationID: applicationId, recordID: recordId }).unwrap()}
    />
  );
}

function FinalSignatureViewer({ applicationId }: { applicationId: number }) {
  const [fetchSignature] = useLazyGetFinalApprovalSignatureQuery();
  return (
    <SignatureImageButton
      alt="Dean final approval e-signature"
      load={() => fetchSignature(applicationId).unwrap()}
    />
  );
}

interface Step {
  key: string;
  title: string;
  icon: React.ReactNode;
  state: 'done' | 'current' | 'upcoming' | 'returned';
  detail?: string;
  when?: string;
}

function shortWhen(value?: string | null): string | undefined {
  if (!value) return undefined;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function applicationStatusLabel(application: WorkflowApplication): string {
  switch (application.status) {
    case 'adviser_endorsed': return 'Adviser endorsed — awaiting panel review';
    case 'panel_review': return application.panel_review_completed_at
      ? 'Panel review complete — awaiting Department Head recommendation'
      : 'Panel review in progress';
    case 'recommended': return 'Recommended by Department Head — awaiting Dean final approval';
    case 'approved': return application.dean_approved_at
      ? 'Finally approved by the Dean'
      : 'Approved';
    default: return (application.status || 'draft').replace(/_/g, ' ');
  }
}

/**
 * Complete defense approval progress:
 * 1) Adviser endorsement, 2) individual panel reviews/signatures,
 * 3) Department Head recommendation, 4) Dean final approval.
 * A defense is only presented as finally approved once the Dean step is done.
 */
export default function ApprovalProgress({ application }: { application: WorkflowApplication }) {
  const records: ApprovalChainRecord[] = application.approval_records ?? [];
  const latestByAction = (actions: string[]) =>
    records.filter((r) => actions.includes(r.action)).sort((a, b) => b.record_id - a.record_id)[0];
  const adviserRecord = latestByAction(['adviser_endorsed', 'adviser_returned']);
  const dhRecord = latestByAction(['dh_recommended', 'dh_returned']);
  const deanRecord = latestByAction(['dean_approved', 'dean_returned']);

  const endorsed = Boolean(application.adviser_endorsed_at)
    || ['adviser_endorsed', 'panel_review', 'recommended', 'approved'].includes(application.status)
    || adviserRecord?.action === 'adviser_endorsed';
  const panelComplete = Boolean(application.panel_review_completed_at)
    || ['recommended', 'approved'].includes(application.status)
    || application.panel_confirmations?.all_approved;
  const dhDone = Boolean(application.dh_recommended_at)
    || ['recommended', 'approved'].includes(application.status)
    || dhRecord?.action === 'dh_recommended';
  const deanDone = Boolean(application.dean_approved_at && application.status === 'approved');

  const steps: Step[] = [
    {
      key: 'adviser',
      title: 'Adviser endorsement',
      icon: <FiUserCheck size={16} />,
      state: adviserRecord?.action === 'adviser_returned' && !endorsed
        ? 'returned'
        : endorsed ? 'done' : application.status === 'submitted' || application.status === 'pending' ? 'current' : 'upcoming',
      when: shortWhen(application.adviser_endorsed_at),
      detail: endorsed
        ? `Endorsed${application.adviser_endorsed_at ? ` on ${formatDateTime(application.adviser_endorsed_at)}` : ''}${application.adviser_endorsed_by ? ` by ${application.adviser_endorsed_by}` : adviserRecord?.actor_name || adviserRecord?.actor ? ` by ${adviserRecord.actor_name || adviserRecord.actor}` : ''}${adviserRecord?.comments ? ` — “${adviserRecord.comments}”` : ''}`
        : 'Waiting for the assigned Adviser to endorse the submitted application.',
    },
    {
      key: 'panel',
      title: 'Panel member reviews & signatures',
      icon: <FiUsers size={16} />,
      state: panelComplete ? 'done' : application.status === 'panel_review' ? 'current' : 'upcoming',
      when: shortWhen(application.panel_review_completed_at),
      detail: panelComplete
        ? `All assigned panel members approved${application.panel_review_completed_at ? ` (completed ${formatDateTime(application.panel_review_completed_at)})` : ''}.`
        : 'Each assigned panel member must approve with their e-signature attached to the defense form.',
    },
    {
      key: 'dh',
      title: 'Department Head recommendation',
      icon: <FiShield size={16} />,
      state: dhRecord?.action === 'dh_returned' && !dhDone
        ? 'returned'
        : dhDone ? 'done' : panelComplete ? 'current' : 'upcoming',
      when: shortWhen(application.dh_recommended_at),
      detail: dhDone
        ? `Recommended${application.dh_recommended_at ? ` on ${formatDateTime(application.dh_recommended_at)}` : ''}${application.dh_recommended_by ? ` by ${application.dh_recommended_by}` : dhRecord?.actor_name || dhRecord?.actor ? ` by ${dhRecord.actor_name || dhRecord.actor}` : ''}${dhRecord?.comments ? ` — “${dhRecord.comments}”` : ''}`
        : 'The Department Head recommends approval only after panel review is complete.',
    },
    {
      key: 'dean',
      title: 'Dean final approval',
      icon: <FiCheckCircle size={16} />,
      state: deanRecord?.action === 'dean_returned' && !deanDone
        ? 'returned'
        : deanDone ? 'done' : dhDone ? 'current' : 'upcoming',
      when: shortWhen(application.dean_approved_at),
      detail: deanDone
        ? `Finally approved by the Dean${application.dean_approved_at ? ` on ${formatDateTime(application.dean_approved_at)}` : ''}${application.dean_approved_by ? ` by ${application.dean_approved_by}` : deanRecord?.actor_name || deanRecord?.actor ? ` by ${deanRecord.actor_name || deanRecord.actor}` : ''}${application.has_final_signature ? ' · Dean signature attached' : ''}${deanRecord?.comments ? ` — “${deanRecord.comments}”` : ''}`
        : 'This defense is NOT finally approved until the Dean approves it.',
    },
  ];

  const currentAttemptApprovals = (application.approvals ?? []).filter(
    (a) => a.attempt === application.attempt,
  );
  const stepStyle = (state: Step['state']) => state === 'done'
    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
    : state === 'returned'
      ? 'border-rose-200 bg-rose-50 text-rose-900'
      : state === 'current'
        ? 'border-blue-200 bg-blue-50 text-blue-900'
        : 'border-slate-200 bg-slate-50 text-slate-600';

  return (
    <section aria-label="Defense approval progress" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-[#142F63]">Defense approval progress</h3>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
          <FiClock size={13} /> {applicationStatusLabel(application)}
          {application.status === 'approved' && application.dean_approved_at
            ? <StatusBadge status="approved" />
            : <StatusBadge status={application.status} />}
        </span>
      </div>

      {/* Horizontal approval timeline (reference style); stacks on mobile. */}
      <div className="relative rounded-2xl border border-brandBorder bg-brandSurface/60 px-4 py-4 sm:px-6" aria-label="Approval timeline">
        <div className="absolute left-8 top-0 h-full w-px bg-brandBorder sm:left-0 sm:right-0 sm:top-8 sm:h-px sm:w-auto" aria-hidden="true" />
        <ol className="relative flex flex-col gap-4 sm:flex-row sm:gap-0">
          {steps.map((step) => (
            <li key={`timeline-${step.key}`} className="flex items-start gap-3 sm:flex-1 sm:flex-col sm:items-center sm:px-2 sm:text-center">
              <span
                className={`z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 text-white shadow-sm ${
                  step.state === 'done'
                    ? 'border-success bg-success'
                    : step.state === 'returned'
                      ? 'border-danger bg-danger'
                      : step.state === 'current'
                        ? 'border-brandGold bg-brandNavy ring-4 ring-brandGold/25'
                        : 'border-slate-300 bg-slate-300'
                }`}
                aria-hidden="true"
              >
                {step.state === 'done' ? <FiCheck size={17} /> : step.state === 'returned' ? <FiX size={16} /> : step.state === 'current' ? <FiClock size={16} /> : <span className="h-2.5 w-2.5 rounded-full bg-white/80" />}
              </span>
              <span className="min-w-0 sm:mt-2">
                <span className="block text-xs font-bold text-ink">{step.title}</span>
                <span className="mt-0.5 block text-[11px] text-mutedSlate">
                  {step.when || (step.state === 'current' ? 'In progress' : step.state === 'returned' ? 'Returned' : 'Pending')}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </div>

      <ol className="grid gap-3 md:grid-cols-2">
        {steps.map((step, index) => (
          <li key={step.key} className={`rounded-2xl border p-4 ${stepStyle(step.state)}`}>
            <p className="flex items-center gap-2 text-sm font-bold">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/70">{step.icon}</span>
              Step {index + 1}: {step.title}
              <span className="ml-auto text-[11px] font-bold uppercase tracking-wide">
                {step.state === 'done' ? 'Complete' : step.state === 'returned' ? 'Returned' : step.state === 'current' ? 'In progress' : 'Pending'}
              </span>
            </p>
            {step.detail ? <p className="mt-2 text-xs leading-5 opacity-90">{step.detail}</p> : null}
            {step.key === 'dean' && application.has_final_signature ? (
              <div className="mt-2">
                <FinalSignatureViewer applicationId={application.application_id} />
              </div>
            ) : null}
          </li>
        ))}
      </ol>

      {!!currentAttemptApprovals.length && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h4 className="flex items-center gap-2 text-sm font-bold text-slate-800">
            <FiPenTool size={15} className="text-[#142F63]" /> Panel reviews &amp; signatures (attempt {application.attempt})
          </h4>
          <ul className="mt-3 divide-y divide-slate-100">
            {currentAttemptApprovals.map((approval) => (
              <li key={approval.approval_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                <span>
                  <span className="font-semibold text-slate-800">{approval.panelist || `Faculty #${approval.faculty_id}`}</span>
                  {approval.decided_at ? <span className="text-slate-500"> · {formatDateTime(approval.decided_at)}</span> : null}
                  {approval.comments ? <span className="text-slate-600"> · “{approval.comments}”</span> : null}
                  {approval.reason ? <span className="text-rose-700"> · Reason: {approval.reason}</span> : null}
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={approval.status} />
                  {approval.has_signature
                    ? <SignatureViewer approvalId={approval.approval_id} />
                    : <span className="text-slate-400">No signature</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!!records.length && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h4 className="text-sm font-bold text-slate-800">Approval history</h4>
          <ul className="mt-3 space-y-2 text-xs text-slate-700">
            {[...records].sort((a, b) => b.record_id - a.record_id).map((record) => (
              <li key={record.record_id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                <span>
                  <span className="font-semibold">{ACTION_LABELS[record.action] || record.action}</span>
                  {' '}· attempt {record.attempt}
                  {record.actor_name || record.actor ? ` · by ${record.actor_name || record.actor}` : ''}
                  {record.role ? ` (${record.role.replace(/_/g, ' ')})` : ''}
                  {record.comments ? ` — “${record.comments}”` : ''}
                </span>
                <span className="flex flex-wrap items-center gap-2 text-slate-500">
                  {record.has_signature ? (
                    <ApprovalRecordSignatureViewer applicationId={application.application_id} recordId={record.record_id} />
                  ) : null}
                  {formatDateTime(record.created_at)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!!application.decision_reason && !['recommended', 'approved'].includes(application.status) && (
        <p className="rounded-xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700" role="status">
          Latest decision: {application.decision_reason}
        </p>
      )}

      {application.schedule && (
        <p className="text-xs text-slate-600">
          <FiClock className="mr-1 inline" />
          Schedule: {application.schedule.date} · {application.schedule.start_time}–{application.schedule.end_time} ·{' '}
          {application.schedule.venue_or_link} <span className="font-semibold">({application.schedule.status})</span>
        </p>
      )}
    </section>
  );
}
