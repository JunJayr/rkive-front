'use client';

import { useState } from 'react';
import { FilePenLine } from 'lucide-react';
import { useGetApplicationQuery, useRespondAssignmentMutation, type PanelInvitation } from '@/redux/features/authApiSlice';
import ReviewDrawer, { Section } from '../workflow/ReviewDrawer';
import { Documents, Members, Submission, Team } from '../workflow/ReviewContent';
import { invitationItem } from '../workflow/reviewFilters';
import { formatDateTime } from '../workflow/errors';

type Props = {
  invitation: PanelInvitation; busy?: boolean; canAccept?: boolean;
  onRespond?: (invitation: PanelInvitation, accept: boolean, reason: string) => Promise<boolean>;
};

export function InvitationDrawer({ invitation, busy, canAccept, onRespond, close }: Props & { close: () => void }) {
  const [respond] = useRespondAssignmentMutation();
  const item = invitationItem(invitation);
  const app = invitation.application;
  const { currentData } = useGetApplicationQuery(app.application_id, {
    pollingInterval: 30000, refetchOnMountOrArgChange: true,
    skip: !invitation.is_active || !!invitation.previous_attempt || invitation.response === 'declined',
  });
  const detail = invitation.is_active && !invitation.previous_attempt && currentData?.attempt === app.attempt
    ? currentData : undefined;
  return <ReviewDrawer item={item} category={invitation.nomination_id ? 'Panel Nomination' : app.stage_label || `${app.stage} defense`}
    close={close} busy={busy} blockApproval={(canAccept ?? invitation.can_accept) ? undefined :
      invitation.panel_eligibility?.message || 'An approved panel registration is required to accept.'}
    decide={async (decision, reason) => {
      const accept = decision === 'approved';
      if (onRespond) {
        if (!await onRespond(invitation, accept, reason)) throw new Error('Invitation response failed.');
      } else {
        await respond({ assignmentID: invitation.assignment_id, decision: accept ? 'accept' : 'decline', reason: accept ? '' : reason }).unwrap();
      }
    }}>
    <Submission title={item.title} department={app.department} adviser={app.adviser_name} date={app.submitted_at} attempt={app.attempt}>
      <p>Invited as <strong>{invitation.position_label}</strong>{item.date && ` on ${formatDateTime(item.date)}`}</p>
    </Submission>
    <Team leader={app.lead_researcher} email={app.student_email} people={app.proponents} />
    {detail && <>
      <Members members={detail.panel} decisions={invitation.nomination_id ? undefined : detail.approvals?.filter(d => d.attempt === app.attempt)} />
      {detail.signed_form_ready && <Documents key={detail.pdf_file} path={`application/${detail.application_id}/${detail.attempt}`} file={detail.pdf_file} />}
    </>}
    {!invitation.can_respond && (invitation.responded_at || invitation.response_reason) && <Section title="Your response">
      {invitation.responded_at && <p>Responded {formatDateTime(invitation.responded_at)}</p>}
      {invitation.response_reason && <p className="whitespace-pre-wrap">Reason: {invitation.response_reason}</p>}
    </Section>}
  </ReviewDrawer>;
}

export default function InvitationCard(props: Props) {
  const [open, setOpen] = useState(false);
  const { application, position_label } = props.invitation;
  return <li className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-brandSurface">
    <div><h3 className="text-sm font-bold text-brandNavy">{application.research_title}</h3>
      <p className="text-xs text-mutedSlate">{application.stage_label} · {position_label} · {application.department}</p></div>
    <button className="rk-btn-primary rk-btn-sm" onClick={() => setOpen(true)}><FilePenLine size={15} /> Review</button>
    {open && <InvitationDrawer {...props} close={() => setOpen(false)} />}
  </li>;
}
