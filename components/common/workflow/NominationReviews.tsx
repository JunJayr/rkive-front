'use client';

import { Users } from 'lucide-react';
import { InvitationDrawer } from '@/components/common/panel/InvitationCard';
import {
  useGetPanelInvitationsQuery, useGetPanelNominationsQuery,
  useReviewNominationAsAdviserMutation, useReviewNominationAsDepartmentHeadMutation,
} from '@/redux/features/authApiSlice';
import ReviewQueue from './ReviewQueue';
import { GroupRoster } from './ManagePanelRoster';
import ReviewDrawer, { Section } from './ReviewDrawer';
import { Documents, Members, Submission, Team } from './ReviewContent';
import { invitationItem, nominationOutcome, researchFields } from './reviewFilters';

const refresh = { refetchOnMountOrArgChange: true, pollingInterval: 30000 };

export function NominationReviewQueue({ head = false }: { head?: boolean }) {
  const nominations = useGetPanelNominationsQuery({ scope: head ? 'department' : 'adviser' }, refresh);
  const invitations = useGetPanelInvitationsQuery({ include_history: true }, { ...refresh, skip: head });
  const [reviewAdviser] = useReviewNominationAsAdviserMutation();
  const [reviewHead] = useReviewNominationAsDepartmentHeadMutation();
  const items = [
    ...(nominations.currentData ?? []).filter(row => row.status !== 'draft').map(nomination => ({
      ...researchFields(nomination), kind: 'nomination' as const, nomination,
      id: `nomination-${nomination.nomination_id}-${nomination.attempt}-${head}`, status: nomination.status,
      token: nomination.review_token, role: head ? 'Department Head' : 'Adviser',
      outcome: nominationOutcome(nomination, head),
    })),
    ...(invitations.currentData ?? []).filter(row => row.position !== 'adviser').map(invitationItem),
  ];
  return <ReviewQueue title="Panel Nominations" icon={<Users size={18} />} items={items}
    description={head ? "Review endorsed nominations after all panel members accept." : "Review nominations and respond to invitations."}
    loading={nominations.isLoading || invitations.isLoading} failed={nominations.isError || invitations.isError}
    onRetry={() => { void nominations.refetch(); if (!head) void invitations.refetch(); }}>
    {(item, close) => {
      if (item.kind === 'invitation') return <InvitationDrawer invitation={item.invitation} close={close} />;
      const row = item.nomination;
      const members = row.panel_invitations;
      return <ReviewDrawer item={item} category="Panel Nomination" close={close}
        signing={head ? 'profile' : 'panel'}
        decide={(decision, comments, signature_consent) => (head ? reviewHead : reviewAdviser)({
          nomination_id: row.nomination_id, decision, comments, attempt: row.attempt, signature_consent,
        }).unwrap()}>
        {head && row.ready_for_department_head && row.permissions?.can_review_as_head === false &&
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">An independent Department Head must review this nomination. You submitted or endorsed it.</p>}
        <Submission title={item.title} department={item.department} adviser={row.adviser_name} date={item.date}>
          <Documents inline file={row.pdf_file || row.docx_file} path={`nomination/${row.nomination_id}/${row.attempt}`} />
        </Submission>
        <Team leader={row.lead_researcher} email={row.student_email} people={row.proponents} />
        <Members members={members}>
          {row.faculty_roster?.filter(m => m.role !== 'adviser' && !members?.some(a => a.faculty_id === m.faculty_id)).map(m =>
            <p key={m.faculty_id}><strong>{m.name}</strong> · {m.label || m.role}</p>)}
        </Members>
        {head && <GroupRoster nominationId={row.nomination_id} onSaved={close} />}
        {item.outcome !== 'Needs Review' && (row.decision_reason || row.my_reviews?.[0]?.reason) &&
          <Section title="Remarks">{row.decision_reason || row.my_reviews?.[0]?.reason}</Section>}
      </ReviewDrawer>;
    }}
  </ReviewQueue>;
}

export const AdviserNominationReviews = NominationReviewQueue;
export const DepartmentHeadNominationReviews = () => <NominationReviewQueue head />;
