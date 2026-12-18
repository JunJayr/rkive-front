'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check, X } from 'lucide-react';

import { StatusBadge } from '@/components/common/Feedback';
import ConfirmationModal from '@/components/common/workflow/ConfirmationModal';
import { QueueBadge, ReviewDetails } from '@/components/common/workflow/ReviewQueue';
import type { PanelInvitation } from '@/redux/features/authApiSlice';

const positionLabels: Record<string, string> = {
  panel_chair: 'Panel Chair',
  adviser: 'Adviser',
  panel1: 'Panel Member',
  panel2: 'Panel Member',
  panel3: 'Panel Member',
  extra: 'Panel Member',
};

/** Panel invitation response card (accept / decline with a required reason). */
export default function InvitationCard({
  invitation,
  busy,
  canAccept,
  onRespond,
}: {
  invitation: PanelInvitation;
  busy: boolean;
  canAccept?: boolean;
  onRespond: (invitation: PanelInvitation, accept: boolean, reason: string) => Promise<boolean>;
}) {
  const [declineOpen, setDeclineOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const eligibility = invitation.panel_eligibility;
  const acceptable = canAccept ?? invitation.can_accept ?? false;
  const declinable = invitation.can_decline ?? invitation.can_respond ?? true;
  const position = positionLabels[invitation.position] || invitation.position_label || 'Panel Member';
  const application = invitation.application;

  const message = (() => {
    if (acceptable) return '';
    if (eligibility && !eligibility.eligible) {
      return eligibility.message || 'Your panel registration must be approved before you can accept this invitation.';
    }
    if (invitation.registration_approved) {
      return 'This invitation is no longer open for acceptance.';
    }
    return 'Your panel registration is still being checked. You can decline this invitation with a reason.';
  })();
  const showRegistrationLink = Boolean(
    eligibility && eligibility.requires_approval
    && ['submitted', 'pending', 'draft', 'rejected', 'revision_required'].includes(eligibility.state),
  );

  const decline = async () => {
    if (!reason.trim()) {
      setError('Enter a reason before declining this invitation.');
      return;
    }
    setError('');
    const ok = await onRespond(invitation, false, reason.trim());
    if (ok) {
      setDeclineOpen(false);
      setReason('');
    }
  };

  return (
    <li className="px-5 py-5 sm:px-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <QueueBadge label={invitation.response === 'pending' ? 'Needs Response'
              : invitation.response === 'accepted' ? 'You: Accepted' : 'You: Declined'}
              tone={invitation.response === 'pending' ? 'gold' : invitation.response === 'accepted' ? 'success' : 'danger'} />
            <QueueBadge label="Panel Invitation" tone="gold" />
            <QueueBadge label={position} tone="navy" />
            <QueueBadge label={application.department || 'No department'} />
          </div>
          <h3 className="mt-2 font-sans text-[15px] font-bold text-ink">
            {application.research_title || 'Untitled research'}
          </h3>
          <ReviewDetails actionable={invitation.can_respond}>
          {application.status && <div className="text-xs text-mutedSlate">
            {invitation.previous_attempt ? 'At response' : 'Overall'}: <StatusBadge status={invitation.nomination_status || application.status} />
          </div>}
          {invitation.response_reason && <p className="whitespace-pre-wrap text-sm text-[#9c2b2b]">Reason: {invitation.response_reason}</p>}
          <dl className="mt-2 grid gap-1 text-xs text-mutedSlate sm:grid-cols-2">
            <div><dt className="inline font-bold text-ink">Lead researcher: </dt><dd className="inline">{application.lead_researcher || '-'}</dd></div>
            <div><dt className="inline font-bold text-ink">Adviser: </dt><dd className="inline">{application.adviser_name || '-'}</dd></div>
            <div><dt className="inline font-bold text-ink">Defense type: </dt><dd className="inline">{application.stage_label || `${application.stage} defense`}</dd></div>
            {invitation.responded_at ? (
              <div><dt className="inline font-bold text-ink">Responded: </dt><dd className="inline">{new Date(invitation.responded_at).toLocaleString('en-PH')}</dd></div>
            ) : null}
          </dl>
          {!!application.proponents?.length && (
            <p className="mt-1 text-xs text-mutedSlate">
              Proponents: {application.proponents.map((person) => person.name).filter(Boolean).join(', ')}
            </p>
          )}
          {invitation.can_respond && !!message && (
            <p className="mt-2 text-sm text-amber-900">
              {message}{' '}
              {showRegistrationLink && <Link className="rk-link" href="/panel/registration">Review panel registration</Link>}
            </p>
          )}
          {invitation.can_respond && <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || !acceptable}
              title={acceptable ? undefined : message || 'You cannot accept this invitation yet.'}
              onClick={() => void onRespond(invitation, true, '')}
              className="rk-btn-success rk-btn-sm disabled:opacity-60"
            >
              <Check size={14} aria-hidden /> Accept invitation
            </button>
            <button
              type="button"
              disabled={busy || !declinable}
              onClick={() => { setDeclineOpen(true); setError(''); }}
              className="rk-btn-danger-outline rk-btn-sm disabled:opacity-60"
            >
              <X size={14} aria-hidden /> Decline
            </button>
          </div>}
          </ReviewDetails>
        </div>
      </div>

      <ConfirmationModal
        open={declineOpen}
        title="Decline Invitation"
        danger
        busy={busy}
        confirmDisabled={!reason.trim()}
        confirmLabel="Confirm Decline"
        cancelLabel="Cancel"
        onCancel={() => { if (!busy) { setDeclineOpen(false); setError(''); } }}
        onConfirm={() => void decline()}
        message={(
          <div className="space-y-3">
            <p className="font-semibold text-ink">{application.research_title || 'Untitled research'}</p>
            <p>Lead researcher: {application.lead_researcher || '-'}</p>
            <p>
              Declining removes you from this panel for this defense and returns the nomination to the
              Department Head for replacement. This decision is recorded in the defense history.
            </p>
            <div>
              <label htmlFor={`decline-reason-${invitation.assignment_id}`} className="rk-label">
                Reason for declining <span className="text-danger">*</span>
              </label>
              <textarea
                id={`decline-reason-${invitation.assignment_id}`}
                value={reason}
                maxLength={1000}
                onChange={(event) => setReason(event.target.value)}
                rows={3}
                className="rk-textarea"
                placeholder="Explain why you cannot serve on this panel."
              />
              <p className="mt-1 text-[11px] text-mutedSlate">{reason.trim().length}/1000 characters</p>
            </div>
            {error ? <p role="alert" className="text-xs font-semibold text-[#9c2b2b]">{error}</p> : null}
          </div>
        )}
      />
    </li>
  );
}
