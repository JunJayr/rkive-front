'use client';

import { useEffect, useState } from 'react';
import { PenLine } from 'lucide-react';

import { StatusBadge } from '@/components/common/Feedback';
import {
  useLazyGetApprovalRecordSignatureQuery,
  useLazyGetApprovalSignatureQuery,
  useLazyGetFinalApprovalSignatureQuery,
  type ApprovalChainRecord,
  type WorkflowApplication,
} from '@/redux/features/authApiSlice';
import { formatDateTime, workflowErrorText } from './errors';
import StageStepper, { type StageStep } from './StageStepper';

export const ACTION_LABELS: Record<string, string> = {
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
      <button type="button" onClick={() => void toggle()} disabled={loading} className="rk-link !text-xs disabled:opacity-50">
        {loading ? 'Loading signature…' : url ? 'Hide signature' : 'View signature'}
      </button>
      {loadError ? <span className="text-xs text-danger">{loadError}</span> : null}
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={alt} className="max-h-20 rounded-lg border border-brandBorder bg-white object-contain p-1" />
      ) : null}
    </span>
  );
}

export function SignatureViewer({ approvalId }: { approvalId: number }) {
  const [fetchSignature] = useLazyGetApprovalSignatureQuery();
  return (
    <SignatureImageButton
      alt="Panelist e-signature"
      load={() => fetchSignature(approvalId).unwrap()}
    />
  );
}

export function ApprovalRecordSignatureViewer({ applicationId, recordId }: { applicationId: number; recordId: number }) {
  const [fetchSignature] = useLazyGetApprovalRecordSignatureQuery();
  return (
    <SignatureImageButton
      alt="Approval record e-signature"
      load={() => fetchSignature({ applicationID: applicationId, recordID: recordId }).unwrap()}
    />
  );
}

export function FinalSignatureViewer({ applicationId }: { applicationId: number }) {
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
      title: 'Panel reviews & signatures',
      state: panelComplete ? 'done' : application.status === 'panel_review' ? 'current' : 'upcoming',
      when: shortWhen(application.panel_review_completed_at),
      detail: panelComplete
        ? `All assigned panel members approved${application.panel_review_completed_at ? ` (completed ${formatDateTime(application.panel_review_completed_at)})` : ''}.`
        : 'Each assigned panel member must approve with their e-signature attached to the defense form.',
    },
    {
      key: 'dh',
      title: 'Department Head recommendation',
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
      state: deanRecord?.action === 'dean_returned' && !deanDone
        ? 'returned'
        : deanDone ? 'done' : dhDone ? 'current' : 'upcoming',
      when: shortWhen(application.dean_approved_at),
      detail: deanDone
        ? `Finally approved by the Dean${application.dean_approved_at ? ` on ${formatDateTime(application.dean_approved_at)}` : ''}${application.dean_approved_by ? ` by ${application.dean_approved_by}` : deanRecord?.actor_name || deanRecord?.actor ? ` by ${deanRecord.actor_name || deanRecord.actor}` : ''}${application.has_final_signature ? ' · Dean signature attached' : ''}${deanRecord?.comments ? ` — “${deanRecord.comments}”` : ''}`
        : 'This defense is NOT finally approved until the Dean approves it.',
    },
  ];

  const stepperSteps: StageStep[] = steps.map((step) => ({
    key: step.key,
    label: step.title,
    state: step.state,
    statusLabel: step.when || (step.state === 'current' ? 'In progress' : step.state === 'returned' ? 'Returned' : 'Pending'),
  }));

  const currentAttemptApprovals = (application.approvals ?? []).filter(
    (a) => a.attempt === application.attempt,
  );

  const stateLabel: Record<Step['state'], string> = {
    done: 'Complete',
    current: 'In progress',
    returned: 'Returned',
    upcoming: 'Pending',
  };

  return (
    <section aria-label="Defense approval progress" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-sans text-sm font-bold text-brandNavy">Defense approval progress</h3>
        <span className="flex flex-wrap items-center gap-2 text-xs text-mutedSlate">
          {applicationStatusLabel(application)}
          <StatusBadge status={application.status} />
        </span>
      </div>

      <div className="rounded-xl border border-brandBorder bg-brandSurface/60 px-4 py-4 sm:px-6">
        <StageStepper steps={stepperSteps} ariaLabel="Approval timeline" />
      </div>

      <ol className="divide-y divide-brandBorder rounded-xl border border-brandBorder bg-white">
        {steps.map((step, index) => (
          <li key={step.key} className="flex gap-3 px-4 py-3.5 sm:px-5">
            <span
              aria-hidden="true"
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                step.state === 'done'
                  ? 'bg-success/15 text-[#0c5c3f]'
                  : step.state === 'returned'
                    ? 'bg-danger/10 text-danger'
                    : step.state === 'current'
                      ? 'bg-brandNavy text-white'
                      : 'bg-slate-100 text-mutedSlate'
              }`}
            >
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-bold text-ink">
                {step.title}
                <span className={`text-[11px] font-semibold uppercase tracking-wide ${
                  step.state === 'done' ? 'text-success' : step.state === 'returned' ? 'text-danger' : step.state === 'current' ? 'text-brandNavy-600' : 'text-mutedSlate'
                }`}>
                  {stateLabel[step.state]}
                </span>
              </p>
              {step.detail ? <p className="mt-1 text-xs leading-5 text-mutedSlate">{step.detail}</p> : null}
              {step.key === 'dean' && application.has_final_signature ? (
                <div className="mt-2">
                  <FinalSignatureViewer applicationId={application.application_id} />
                </div>
              ) : null}
            </div>
          </li>
        ))}
      </ol>

      {!!currentAttemptApprovals.length && (
        <div className="rounded-xl border border-brandBorder bg-white px-4 py-4 sm:px-5">
          <h4 className="flex items-center gap-2 font-sans text-[13px] font-bold text-ink">
            <PenLine size={15} className="text-brandNavy" aria-hidden /> Panel reviews &amp; signatures (attempt {application.attempt})
          </h4>
          <ul className="mt-2 divide-y divide-brandBorder/70">
            {currentAttemptApprovals.map((approval) => (
              <li key={approval.approval_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                <span className="min-w-0">
                  <span className="font-semibold text-ink">{approval.panelist || `Faculty #${approval.faculty_id}`}</span>
                  {approval.decided_at ? <span className="text-mutedSlate"> · {formatDateTime(approval.decided_at)}</span> : null}
                  {approval.comments ? <span className="text-mutedSlate"> · “{approval.comments}”</span> : null}
                  {approval.reason ? <span className="text-danger"> · Reason: {approval.reason}</span> : null}
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={approval.status} />
                  {approval.has_signature
                    ? <SignatureViewer approvalId={approval.approval_id} />
                    : <span className="text-mutedSlate">No signature</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!!records.length && (
        <div className="rounded-xl border border-brandBorder bg-white px-4 py-4 sm:px-5">
          <h4 className="font-sans text-[13px] font-bold text-ink">Approval history</h4>
          <ul className="mt-2 space-y-1.5 text-xs text-mutedSlate">
            {[...records].sort((a, b) => b.record_id - a.record_id).map((record) => (
              <li key={record.record_id} className="flex flex-wrap items-center justify-between gap-2 border-b border-brandBorder/70 py-2 last:border-0">
                <span className="min-w-0">
                  <span className="font-semibold text-ink">{ACTION_LABELS[record.action] || record.action}</span>
                  {' '}· attempt {record.attempt}
                  {record.actor_name || record.actor ? ` · by ${record.actor_name || record.actor}` : ''}
                  {record.role ? ` (${record.role.replace(/_/g, ' ')})` : ''}
                  {record.comments ? ` — “${record.comments}”` : ''}
                </span>
                <span className="flex flex-wrap items-center gap-2">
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
        <p className="rounded-lg bg-danger/10 px-3.5 py-2.5 text-xs font-semibold text-[#9c2b2b]" role="status">
          Latest decision: {application.decision_reason}
        </p>
      )}

      {application.schedule && (
        <p className="text-xs text-mutedSlate">
          Schedule: <span className="font-semibold text-ink">{application.schedule.date} · {application.schedule.start_time}–{application.schedule.end_time}</span> ·{' '}
          {application.schedule.venue_or_link} <StatusBadge status={application.schedule.published ? 'confirmed' : 'proposed'} label={application.scheduling_status_label} withDot={false} />
        </p>
      )}
    </section>
  );
}
