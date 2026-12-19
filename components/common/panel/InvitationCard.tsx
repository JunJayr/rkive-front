'use client';

import { useGetApplicationQuery, useRespondAssignmentMutation, type PanelInvitation } from '@/redux/features/authApiSlice';
import ReviewDrawer, { Section } from '../workflow/ReviewDrawer';
import { DefenseScheduleSection, Documents, Members, Submission, Team } from '../workflow/ReviewContent';
import { invitationItem } from '../workflow/reviewFilters';
import { formatDateTime } from '../workflow/errors';

export function InvitationDrawer({ invitation, close }: { invitation: PanelInvitation; close: () => void }) {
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
    close={close} blockApproval={invitation.can_accept ? undefined :
      invitation.panel_eligibility?.message || 'An approved panel registration is required to accept.'}
    signing="panel" decide={async (decision, reason, signature_consent) => {
      const accept = decision === 'approved';
      await respond({ assignmentID: invitation.assignment_id, decision: accept ? 'accept' : 'decline', reason: accept ? '' : reason, signature_consent }).unwrap();
    }}>
    <Submission title={item.title} department={app.department} adviser={app.adviser_name} date={app.submitted_at}>
      <p>Invited as <strong>Panel</strong>{item.date && ` on ${formatDateTime(item.date)}`}</p>
      {detail?.signed_form_ready && <Documents inline key={detail.pdf_file} path={`application/${detail.application_id}/${detail.attempt}`} file={detail.pdf_file} />}
    </Submission>
    <Team leader={app.lead_researcher} email={app.student_email} people={app.proponents} />
    {detail && <>
      <Members members={detail.panel} decisions={invitation.nomination_id ? undefined : detail.approvals?.filter(d => d.attempt === app.attempt)} />
      {!invitation.nomination_id && <DefenseScheduleSection app={detail} />}
    </>}
    {!invitation.can_respond && (invitation.responded_at || invitation.response_reason) && <Section title="Your response">
      {invitation.responded_at && <p>Responded {formatDateTime(invitation.responded_at)}</p>}
      {invitation.response_reason && <p className="whitespace-pre-wrap">Reason: {invitation.response_reason}</p>}
    </Section>}
  </ReviewDrawer>;
}
