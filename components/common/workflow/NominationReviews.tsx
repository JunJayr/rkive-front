'use client';

import { Users } from 'lucide-react';
import { InvitationDrawer } from '@/components/common/panel/InvitationCard';
import {
  useGetPanelInvitationsQuery, useGetPanelNominationsQuery,
  useReviewNominationAsAdviserMutation, useReviewNominationAsDepartmentHeadMutation, type PanelNomination,
} from '@/redux/features/authApiSlice';
import { useAppSelector } from '@/redux/hooks';
import ReviewQueue, { DecisionHistory } from './ReviewQueue';
import ReviewDrawer, { Section } from './ReviewDrawer';
import { Documents, Members, Submission, Team } from './ReviewContent';
import { invitationItem, nominationOutcome, researchFields } from './reviewFilters';
import StageStepper, { type StageStep } from './StageStepper';
import { formatDateTime } from './errors';

const refresh = { refetchOnMountOrArgChange: true, pollingInterval: 30000 };

export const NOMINATION_STAGE_LABELS: Array<{ status: string; label: string }> = [
  { status: 'submitted', label: '1 - Student submitted' },
  { status: 'adviser_approved', label: '2 - Adviser approved' },
  { status: 'panel_invited', label: '3 - Panel invitations sent' },
  { status: 'approved', label: '4 - Department Head final approval' },
];

export function NominationStageTracker({ nomination }: { nomination: PanelNomination }) {
  const order = ['draft', 'submitted', 'pending', 'adviser_approved', 'panel_invited', 'approved'];
  const currentRank = order.indexOf(nomination.status === 'replacement_required' ? 'panel_invited' : nomination.status);
  const declined = nomination.panel_invitations?.some((i) => i.response === 'declined');
  const steps: StageStep[] = NOMINATION_STAGE_LABELS.map((stage) => {
    const rank = order.indexOf(stage.status);
    const state: StageStep['state'] = nomination.ready_for_department_head
      ? stage.status === 'approved' ? 'current' : 'done'
      : nomination.status === 'approved' || currentRank > rank
      ? 'done'
      : currentRank === rank
        ? 'current'
        : 'upcoming';
    return {
      key: stage.status,
      label: stage.label,
      state,
      statusLabel:
        stage.status === 'panel_invited' && declined
          ? 'Replacement required'
          : state === 'done'
            ? 'Complete'
            : state === 'current'
              ? 'In progress'
              : undefined,
    };
  });
  return (
    <div className="rounded-xl border border-brandBorder bg-white px-4 py-3.5">
      <StageStepper steps={steps} ariaLabel="Panel nomination progress" />
      {declined && (
        <p className="mt-2 text-center text-[11px] font-semibold text-[#9c2b2b]">
          A panelist declined - a replacement is required before final approval.
        </p>
      )}
    </div>
  );
}

export function NominationReviewQueue() {
  const head = useAppSelector(state => state.auth.accountType === 'department_head');
  const nominations = useGetPanelNominationsQuery({ scope: head ? 'department' : 'adviser' }, refresh);
  const invitations = useGetPanelInvitationsQuery({ include_history: true }, refresh);
  const [reviewAdviser] = useReviewNominationAsAdviserMutation();
  const [reviewHead] = useReviewNominationAsDepartmentHeadMutation();
  const items = [
    ...(nominations.currentData ?? []).filter(row => row.status !== 'draft').map(nomination => ({
      ...researchFields(nomination), kind: 'nomination' as const, nomination,
      id: `nomination-${nomination.nomination_id}-${nomination.attempt}-${head}`, status: nomination.status,
      token: nomination.review_token, role: head ? 'Department Head review' : 'Adviser review',
      outcome: nominationOutcome(nomination, head),
    })),
    ...(invitations.currentData ?? []).filter(row => row.nomination_id != null && row.position !== 'adviser').map(invitationItem),
  ];
  return <ReviewQueue title="Panel Nominations" icon={<Users size={18} />} items={items}
    description="Review your advisees’ nominations or respond to invitations as a chair or member."
    loading={nominations.isLoading || invitations.isLoading} failed={nominations.isError || invitations.isError}
    onRetry={() => { void nominations.refetch(); void invitations.refetch(); }}>
    {(item, close) => {
      if (item.kind === 'invitation') return <InvitationDrawer invitation={item.invitation} close={close} />;
      const row = item.nomination;
      const members = row.panel_invitations;
      return <ReviewDrawer item={item} category="Panel Nomination" close={close}
        decide={(decision, comments) => (head ? reviewHead : reviewAdviser)({
          nomination_id: row.nomination_id, decision, comments, attempt: row.attempt,
        }).unwrap()}>
        <Submission title={item.title} department={item.department} adviser={row.adviser_name} date={item.date} attempt={row.attempt} />
        <Team leader={row.lead_researcher} email={row.student_email} people={row.proponents} />
        {!!members?.length && <Members members={members} />}
        {!!row.faculty_roster?.some(m => m.role !== 'adviser' && !members?.some(a => a.faculty_id === m.faculty_id)) &&
          <Section title={members?.length ? 'Awaiting endorsement before invitation' : 'Nominated panel'}>
          {row.faculty_roster.filter(m => m.role !== 'adviser' && !members?.some(a => a.faculty_id === m.faculty_id)).map(m =>
            <p key={m.faculty_id}><strong>{m.name}</strong> · {m.label || m.role}
              {['submitted', 'pending'].includes(row.status) && ' · Awaiting Endorsement'}</p>)}
        </Section>}
        <Documents file={row.pdf_file || row.docx_file} path={`nomination/${row.nomination_id}/${row.attempt}`} />
        <Section title="Approval timeline">
          {!['rejected', 'revision_required'].includes(row.status) && <NominationStageTracker nomination={row} />}
          {row.adviser_approved_at && head && <p>Adviser approved · {formatDateTime(row.adviser_approved_at)}</p>}
          {row.department_head_approved_at && !head && <p>Department Head approved · {formatDateTime(row.department_head_approved_at)}</p>}
          <DecisionHistory reviews={row.my_reviews} />
          {row.decision_reason && row.decision_reason !== row.my_reviews?.[0]?.reason && <p>Reason: {row.decision_reason}</p>}
        </Section>
      </ReviewDrawer>;
    }}
  </ReviewQueue>;
}

export const AdviserNominationReviews = NominationReviewQueue;
export const DepartmentHeadNominationReviews = NominationReviewQueue;
