'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AlertTriangle, Check, PencilLine, X } from 'lucide-react';

import { StatusBadge } from '@/components/common/Feedback';
import ApprovalProgress from '@/components/common/workflow/ApprovalProgress';
import ConfirmationModal from '@/components/common/workflow/ConfirmationModal';
import { REGISTERED_SIGNATURE_NOTICE } from '@/components/common/workflow/Registrations';
import type { WorkflowApplication } from '@/redux/features/authApiSlice';

/**
 * Panel defense decision card (approve with signature / request revision /
 * reject). Extracted from the former all-in-one panel dashboard; the
 * decision rules are enforced by the backend (record_panel_decision).
 */
export default function DecisionCard({
  application,
  facultyId,
  busy,
  canDecide,
  hasRegisteredSignature,
  onDecide,
  onAttach,
}: {
  application: WorkflowApplication;
  facultyId?: number | null;
  busy: boolean;
  canDecide: boolean;
  hasRegisteredSignature: boolean;
  onDecide: (application: WorkflowApplication, decision: 'approve' | 'reject' | 'revision', reason: string, comments: string, signature: File | null) => void;
  onAttach: (application: WorkflowApplication, file: File | null) => void;
}) {
  const [reason, setReason] = useState('');
  const [comments, setComments] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [confirmApproveOpen, setConfirmApproveOpen] = useState(false);

  const myPanelIds = new Set(
    (application.panel || [])
      .filter((member) => member.faculty_id === facultyId || Boolean((member as { is_mine?: boolean }).is_mine))
      .map((member) => member.faculty_id)
      .filter((id): id is number => typeof id === 'number')
  );
  const myApproval = application.approvals?.find((approval) =>
    myPanelIds.has(approval.faculty_id) && approval.attempt === application.attempt
  );
  const decided = Boolean(myApproval && ['approved', 'rejected', 'revision_required'].includes(myApproval.status));

  return (
    <li className="px-5 py-5 sm:px-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={application.status} />
            <span className="text-xs font-medium text-mutedSlate">{application.stage_label}</span>
            <span className="text-xs font-medium text-mutedSlate">attempt {application.attempt}</span>
          </div>
          <h3 className="mt-2 font-sans text-[15px] font-bold text-ink">{application.research_title || 'Untitled research'}</h3>
          <p className="mt-1 text-sm text-mutedSlate">Lead researcher: {application.lead_researcher || '—'}</p>
          {!!application.decision_reason && (
            <p className="mt-2 text-xs font-semibold text-[#9c2b2b]">Decision reason: {application.decision_reason}</p>
          )}
          {myApproval && (
            <p className="mt-2 text-xs text-mutedSlate">
              Your decision: <span className="font-bold text-ink">{myApproval.status.replace('_', ' ')}</span>
              {myApproval.has_signature ? ' · signature attached' : ' · no signature attached'}
              {myApproval.reason ? ` · ${myApproval.reason}` : ''}
            </p>
          )}
          {!!application.approvals?.filter((a) => a.attempt === application.attempt && a.status !== 'pending').length && (
            <div className="mt-3 rounded-lg border border-brandBorder bg-brandSurface/60 px-3.5 py-3">
              <p className="text-[11px] font-bold uppercase tracking-wide text-mutedSlate">Panel review history (this attempt)</p>
              <ul className="mt-1.5 space-y-1 text-xs text-mutedSlate">
                {application.approvals
                  .filter((a) => a.attempt === application.attempt && a.status !== 'pending')
                  .map((a) => (
                    <li key={a.approval_id}>
                      <span className="font-semibold text-ink">{a.panelist}</span> — {a.status.replace('_', ' ')}
                      {a.decided_at ? ` · ${new Date(a.decided_at).toLocaleString()}` : ''}
                      {a.has_signature ? ' · signature attached' : ''}
                      {a.reason ? ` · ${a.reason}` : ''}
                      {a.comments ? ` · “${a.comments}”` : ''}
                    </li>
                  ))}
              </ul>
            </div>
          )}
          <details className="group mt-3 rounded-lg border border-brandBorder bg-white px-3.5 py-3">
            <summary className="cursor-pointer text-xs font-bold text-brandNavy marker:text-brandGold">
              Full approval timeline — Adviser → Panel → Department Head → Dean
            </summary>
            <div className="mt-3">
              <ApprovalProgress application={application} />
            </div>
          </details>
        </div>
        <div className="w-full shrink-0 space-y-3 xl:w-96">
          <div className="rounded-xl border border-brandBorder bg-brandSurface/60 p-3.5">
            <p className="mb-2.5 flex items-start gap-1.5 rounded-lg border border-warning/40 bg-warning/10 px-2.5 py-2 text-[11px] font-semibold leading-4 text-[#7c4a08]">
              <AlertTriangle className="mt-0.5 shrink-0" size={12} aria-hidden />
              <span>{REGISTERED_SIGNATURE_NOTICE}</span>
            </p>
            <p className="rk-label">
              Your signature{' '}
              <span className="font-normal text-mutedSlate">
                {myApproval?.has_signature
                  ? '(attached — snapshotted at approval)'
                  : hasRegisteredSignature
                    ? '(saved signature will be snapshotted on approval)'
                    : '(required to approve — add one in Account settings)'}
              </span>
            </p>
            {!decided && !myApproval?.has_signature && (
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy || !hasRegisteredSignature} onClick={() => onAttach(application, null)} className="rk-btn-secondary rk-btn-sm disabled:opacity-50">
                  Attach my saved signature
                </button>
                {!hasRegisteredSignature ? (
                  <Link href="/panel/settings" className="rk-btn-secondary rk-btn-sm">Add signature in Account settings</Link>
                ) : null}
              </div>
            )}
          </div>
          {!decided ? (
            <>
              <div>
                <label htmlFor={`decision-reason-${application.application_id}`} className="rk-label">
                  Reason <span className="font-normal text-mutedSlate">(required for reject / revision)</span>
                </label>
                <textarea
                  id={`decision-reason-${application.application_id}`}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  rows={2}
                  className="rk-textarea"
                  placeholder="Reason for rejection or revision request…"
                />
              </div>
              <div>
                <label htmlFor={`decision-comments-${application.application_id}`} className="rk-label">
                  Comments <span className="font-normal text-mutedSlate">(optional)</span>
                </label>
                <textarea
                  id={`decision-comments-${application.application_id}`}
                  value={comments}
                  onChange={(event) => setComments(event.target.value)}
                  rows={2}
                  className="rk-textarea"
                  placeholder="Additional remarks for the research group…"
                />
              </div>
              {localError && <p className="text-xs font-semibold text-danger" role="alert">{localError}</p>}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy || !canDecide}
                  title={canDecide ? undefined : 'Your panel eligibility approval is required before you can record defense decisions.'}
                  onClick={() => {
                    if (!myApproval?.has_signature && !hasRegisteredSignature) {
                      setLocalError('No signature is saved. Add your signature in Account settings first.');
                      return;
                    }
                    setLocalError(null);
                    setConfirmApproveOpen(true);
                  }}
                  className="rk-btn-success rk-btn-sm disabled:opacity-60"
                >
                  <Check size={14} aria-hidden /> Approve with signature
                </button>
                <button type="button" disabled={busy || !canDecide || !reason.trim()} onClick={() => onDecide(application, 'revision', reason, comments, null)} className="rk-btn-amber rk-btn-sm disabled:opacity-60">
                  <PencilLine size={14} aria-hidden /> Request revision
                </button>
                <button type="button" disabled={busy || !canDecide || !reason.trim()} onClick={() => onDecide(application, 'reject', reason, comments, null)} className="rk-btn-danger rk-btn-sm disabled:opacity-60">
                  <X size={14} aria-hidden /> Reject
                </button>
              </div>
            </>
          ) : (
            <p className="text-xs leading-5 text-mutedSlate">Your decision for this attempt is final. Prior decisions are preserved in the application history.</p>
          )}
        </div>
      </div>
      <ConfirmationModal
        open={confirmApproveOpen}
        title="Approve this defense?"
        message={(
          <>
            <p>
              Your e-signature will be attached to the official defense form for{' '}
              <strong className="text-ink">{application.research_title || 'this application'}</strong>.
              This decision cannot be changed for this attempt.
            </p>
            <p className="mt-2">{REGISTERED_SIGNATURE_NOTICE}</p>
          </>
        )}
        confirmLabel="Yes, approve with my signature"
        busy={busy}
        onCancel={() => setConfirmApproveOpen(false)}
        onConfirm={() => {
          setConfirmApproveOpen(false);
          onDecide(application, 'approve', '', comments, null);
        }}
      />
    </li>
  );
}
