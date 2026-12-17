'use client';

import { useState } from 'react';
import { Check, X } from 'lucide-react';

import { StatusBadge } from '@/components/common/Feedback';
import type { PanelInvitation } from '@/redux/features/authApiSlice';

/** Panel invitation response card (accept / decline with reason). */
export default function InvitationCard({
  invitation,
  busy,
  canAccept,
  onRespond,
}: {
  invitation: PanelInvitation;
  busy: boolean;
  canAccept: boolean;
  onRespond: (invitation: PanelInvitation, accept: boolean, reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  return (
    <li className="px-5 py-5 sm:px-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status="pending" label="Invitation pending" />
            <span className="text-xs font-medium text-mutedSlate">{invitation.position_label}</span>
            <span className="text-xs font-medium text-mutedSlate">{invitation.application.department}</span>
          </div>
          <h3 className="mt-2 font-sans text-[15px] font-bold text-ink">{invitation.application.research_title || 'Untitled research'}</h3>
          <p className="mt-1 text-sm text-mutedSlate">Lead researcher: {invitation.application.lead_researcher || '—'}</p>
          <p className="mt-1 text-xs text-mutedSlate">
            {invitation.application.stage.replace('_', ' ')} · attempt {invitation.application.attempt} · {invitation.application.status.replace(/_/g, ' ')}
          </p>
        </div>
        <div className="w-full shrink-0 xl:w-96">
          <label htmlFor={`invite-reason-${invitation.assignment_id}`} className="rk-label">
            Reason <span className="font-normal text-mutedSlate">(required to decline)</span>
          </label>
          <textarea
            id={`invite-reason-${invitation.assignment_id}`}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={2}
            className="rk-textarea"
            placeholder="Explain why you cannot serve on this panel…"
          />
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || !canAccept}
              title={canAccept ? undefined : 'Your panel eligibility approval is required before you can accept assignments.'}
              onClick={() => onRespond(invitation, true, '')}
              className="rk-btn-success rk-btn-sm disabled:opacity-60"
            >
              <Check size={14} aria-hidden /> Accept invitation
            </button>
            <button type="button" disabled={busy || !reason.trim()} onClick={() => onRespond(invitation, false, reason)} className="rk-btn-danger-outline rk-btn-sm disabled:opacity-60">
              <X size={14} aria-hidden /> Decline
            </button>
          </div>
        </div>
      </div>
    </li>
  );
}
