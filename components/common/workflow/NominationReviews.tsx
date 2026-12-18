'use client';

import { useState } from 'react';
import { FiUsers } from 'react-icons/fi';
import { toast } from 'react-toastify';

import { StatusBadge } from '@/components/common/Feedback';
import InvitationCard from '@/components/common/panel/InvitationCard';
import {
  useAssignPanelistMutation,
  useGetFacultyQuery,
  useGetPanelInvitationsQuery,
  useGetPanelNominationsQuery,
  useRespondAssignmentMutation,
  useReviewNominationAsAdviserMutation,
  useReviewNominationAsDepartmentHeadMutation,
  type PanelInvitation,
  type PanelNomination,
  type RegistrationDecision,
} from '@/redux/features/authApiSlice';
import { useAppSelector } from '@/redux/hooks';
import { FacultySelector } from './FacultySelector';
import ReviewQueue, {
  DecisionHistory, PersonalBadge, QueueBadge, ReviewDetails, type ReviewQueueMessage,
} from './ReviewQueue';
import { invitationItem, nominationOutcome, researchFields } from './reviewFilters';
import StageStepper, { type StageStep } from './StageStepper';
import { formatDateTime, workflowErrorText, workflowInputClass } from './errors';

const labelClass = 'rk-label';
const refresh = { refetchOnMountOrArgChange: true, pollingInterval: 30000 };

export const NOMINATION_STAGE_LABELS: Array<{ status: string; label: string }> = [
  { status: 'submitted', label: '1 - Student submitted' },
  { status: 'adviser_approved', label: '2 - Adviser approved' },
  { status: 'panel_invited', label: '3 - Panel invitations sent' },
  { status: 'approved', label: '4 - Department Head final approval' },
];

export function NominationStageTracker({ nomination }: { nomination: PanelNomination }) {
  const order = ['draft', 'submitted', 'pending', 'adviser_approved', 'panel_invited', 'approved'];
  const currentRank = order.indexOf(nomination.status);
  const declined = nomination.panel_invitations?.some((i) => i.response === 'declined');
  const steps: StageStep[] = NOMINATION_STAGE_LABELS.map((stage) => {
    const rank = order.indexOf(stage.status);
    const state: StageStep['state'] = nomination.status === 'approved' || currentRank > rank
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

function InvitationList({ nomination }: { nomination: PanelNomination }) {
  if (!nomination.panel_invitations?.length) {
    return <p className="text-xs text-mutedSlate">Panel invitations are sent after Adviser approval.</p>;
  }
  return (
    <ul className="space-y-1.5">
      {nomination.panel_invitations.map((member) => (
        <li key={member.assignment_id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs ring-1 ring-brandBorder">
          <span className="text-mutedSlate">
            <span className="font-semibold text-ink">{member.name || 'Unknown panelist'}</span>
            <span className="text-mutedSlate/70"> - {member.position_label}</span>
            {member.response_reason ? <span className="block text-[#9c2b2b]">Reason: {member.response_reason}</span> : null}
            {member.responded_at ? <span className="block text-mutedSlate/70">{formatDateTime(member.responded_at)}</span> : null}
          </span>
          <StatusBadge status={member.response} />
        </li>
      ))}
    </ul>
  );
}

export function NominationReviewQueue() {
  const role = useAppSelector((state) => state.auth.accountType);
  const isHead = role === 'department_head';
  const nominations = useGetPanelNominationsQuery(
    { scope: isHead ? 'department' : 'adviser' }, refresh,
  );
  const invitations = useGetPanelInvitationsQuery({ include_history: true }, refresh);
  const [reviewAdviser, { isLoading: reviewingAdviser }] = useReviewNominationAsAdviserMutation();
  const [reviewHead, { isLoading: reviewingHead }] = useReviewNominationAsDepartmentHeadMutation();
  const [respond, { isLoading: responding }] = useRespondAssignmentMutation();
  const [assignPanelist, { isLoading: assigning }] = useAssignPanelistMutation();
  const { data: faculty = [] } = useGetFacultyQuery();
  const [comments, setComments] = useState<Record<number, string>>({});
  const [replacements, setReplacements] = useState<Record<number, string>>({});
  const [message, setMessage] = useState<ReviewQueueMessage>(null);
  const items = [
    ...(nominations.data ?? []).filter(row => row.status !== 'draft').map(nomination => ({
      ...researchFields(nomination), kind: 'nomination' as const, nomination,
      outcome: nominationOutcome(nomination, isHead),
    })),
    ...(invitations.data ?? []).filter(row => row.nomination_id != null).map(invitationItem),
  ];

  const decide = async (nomination: PanelNomination, decision: RegistrationDecision) => {
    setMessage(null);
    const text = (comments[nomination.nomination_id] ?? '').trim();
    if (decision !== 'approved' && !text) {
      setMessage({ tone: 'error', text: 'A reason is required when rejecting or requesting revision.' });
      return;
    }
    try {
      if (isHead) {
        await reviewHead({ nomination_id: nomination.nomination_id, decision, comments: text }).unwrap();
      } else {
        await reviewAdviser({ nomination_id: nomination.nomination_id, decision, comments: text }).unwrap();
      }
      setComments(prev => ({ ...prev, [nomination.nomination_id]: '' }));
      setMessage({
        tone: 'success',
        text: isHead
          ? `Department Head decision recorded: ${decision.replace('_', ' ')}.`
          : decision === 'approved' ? 'Nomination approved. Panel invitations have been sent.' : `Nomination ${decision.replace('_', ' ')}.`,
      });
      await nominations.refetch();
      await invitations.refetch();
    } catch (error) {
      setMessage({ tone: 'error', text: workflowErrorText(error) });
    }
  };

  const answer = async (invitation: PanelInvitation, accept: boolean, reason: string) => {
    try {
      await respond({ assignmentID: invitation.assignment_id, decision: accept ? 'accept' : 'decline', reason }).unwrap();
      toast.success(accept ? 'Invitation accepted.' : 'Invitation declined.');
      await invitations.refetch();
      return true;
    } catch (error) {
      toast.error(workflowErrorText(error));
      return false;
    }
  };

  const replaceDeclined = async (nomination: PanelNomination, assignmentId: number, position: string) => {
    setMessage(null);
    const applicationID = nomination.seeded_application_id;
    const facultyId = Number(replacements[assignmentId] ?? 0);
    if (!applicationID) {
      setMessage({ tone: 'error', text: 'No panel draft is linked to this nomination yet.' });
      return;
    }
    if (!facultyId) {
      setMessage({ tone: 'error', text: 'Select a replacement panelist first.' });
      return;
    }
    try {
      await assignPanelist({
        applicationID, faculty_id: facultyId, position,
        replace_assignment_id: assignmentId,
      }).unwrap();
      setMessage({ tone: 'success', text: 'Replacement panelist invited. Final approval remains blocked until they accept.' });
      await nominations.refetch();
    } catch (error) {
      setMessage({ tone: 'error', text: workflowErrorText(error) });
    }
  };

  const busy = reviewingAdviser || reviewingHead || responding || assigning;
  const loading = nominations.isLoading || invitations.isLoading;
  const failed = nominations.isError || invitations.isError;
  const renderNomination = (nomination: PanelNomination, outcome: ReturnType<typeof nominationOutcome>) => {
    const actionable = outcome === 'Needs Review';
    return (
    <li key={`n-${nomination.nomination_id}-${nomination.attempt}-${outcome}`} className="[overflow-wrap:anywhere] px-5 py-5 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <PersonalBadge outcome={outcome} />
            <QueueBadge label={isHead ? 'Department Head Review' : 'Adviser Review'} tone="navy" />
            <span className="text-xs text-mutedSlate">Overall:</span>
            <StatusBadge status={nomination.status} />
          </div>
          <h3 className="mt-2 font-sans text-[15px] font-bold text-ink">{nomination.research_title || 'Untitled research'}</h3>
          <dl className="mt-1 grid gap-1 text-xs text-mutedSlate sm:grid-cols-2">
            <div><dt className="inline font-bold text-ink">Lead researcher: </dt><dd className="inline">{nomination.lead_researcher || '-'}</dd></div>
            <div><dt className="inline font-bold text-ink">Department: </dt><dd className="inline">{nomination.department || '-'}</dd></div>
            <div><dt className="inline font-bold text-ink">Adviser: </dt><dd className="inline">{nomination.adviser_name || '-'}</dd></div>
            <div><dt className="inline font-bold text-ink">Submitted: </dt><dd className="inline">{formatDateTime(nomination.submitted_at)}</dd></div>
          </dl>
        </div>
      </div>

      <ReviewDetails actionable={actionable}>
          <DecisionHistory reviews={nomination.my_reviews} />
          <NominationStageTracker nomination={nomination} />
          {!!nomination.faculty_roster?.length && (
            <p className="text-xs text-mutedSlate">
              Nominated roster: {nomination.faculty_roster.map((m) => `${m.name} (${m.label || m.role})`).join('; ')}
            </p>
          )}
          <InvitationList nomination={nomination} />
          {!!nomination.decision_reason && nomination.decision_reason !== nomination.my_reviews?.[0]?.reason && (
            <p className="text-xs text-[#9c2b2b]">Overall decision reason: {nomination.decision_reason}</p>
          )}

      {actionable && isHead && nomination.panel_invitations?.some(i => i.response === 'declined') && (
        <div className="mt-3 space-y-3">
          {nomination.panel_invitations.filter((i) => i.response === 'declined').map((declined) => {
            const assignedIds = new Set((nomination.panel_invitations ?? []).map((i) => i.faculty_id));
            return (
              <div key={`replace-${declined.assignment_id}`} className="flex flex-wrap items-end gap-2 rounded-xl border border-danger/25 bg-danger/5 p-3">
                <div className="min-w-[12rem] flex-1">
                  <label htmlFor={`replace-${declined.assignment_id}`} className={labelClass}>
                    Replacement for {declined.name} ({declined.position_label})
                  </label>
                  <FacultySelector
                    id={`replace-${declined.assignment_id}`}
                    faculty={faculty.filter((f) => !assignedIds.has(f.facultyID))}
                    value={replacements[declined.assignment_id] ?? ''}
                    onChange={(facultyId) => setReplacements((prev) => ({ ...prev, [declined.assignment_id]: facultyId }))}
                    department={nomination.department}
                    placeholder="Select replacement panelist."
                  />
                </div>
                <button
                  type="button"
                  disabled={assigning || !replacements[declined.assignment_id]}
                  onClick={() => void replaceDeclined(nomination, declined.assignment_id, declined.position)}
                  className="rk-btn-secondary rk-btn-sm disabled:opacity-50"
                >
                  Send replacement invitation
                </button>
              </div>
            );
          })}
        </div>
      )}

      {actionable && (
        <div className="mt-3 space-y-2">
          <label htmlFor={`nomination-comments-${nomination.nomination_id}`} className={labelClass}>
            Comments (required to reject / request revision)
          </label>
          <textarea
            id={`nomination-comments-${nomination.nomination_id}`}
            value={comments[nomination.nomination_id] ?? ''}
            onChange={(event) => setComments((prev) => ({ ...prev, [nomination.nomination_id]: event.target.value }))}
            rows={2}
            placeholder={isHead ? 'Final approval note, or the reason for returning.' : 'Optional approval note, or the reason for returning.'}
            className={workflowInputClass}
          />
          <NominationDecisionButtons
            busy={busy}
            onDecide={(decision) => void decide(nomination, decision)}
          />
        </div>
      )}
      </ReviewDetails>
    </li>
    );
  };

  return (
    <ReviewQueue
      title="Panel nominations"
      icon={<FiUsers aria-hidden />}
      description={
        isHead
          ? 'Final step: Adviser-approved nominations and panel invitation responses awaiting your decision.'
          : 'Review nominations assigned to you and respond to your panel invitations.'
      }
      items={items} loading={loading} failed={failed} message={message}
      onRetry={() => { void nominations.refetch(); void invitations.refetch(); }}
    >
      {item => item.kind === 'invitation'
        ? <InvitationCard key={item.id} invitation={item.invitation} busy={responding} onRespond={answer} />
        : renderNomination(item.nomination, item.outcome)}
    </ReviewQueue>
  );
}

function NominationDecisionButtons({ busy, onDecide }: { busy: boolean; onDecide: (decision: RegistrationDecision) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className="rk-btn-success rk-btn-sm" disabled={busy} onClick={() => onDecide('approved')}>
        Approve
      </button>
      <button type="button" className="rk-btn-secondary rk-btn-sm" disabled={busy} onClick={() => onDecide('revision_required')}>
        Request revision
      </button>
      <button type="button" className="rk-btn-danger-outline rk-btn-sm" disabled={busy} onClick={() => onDecide('rejected')}>
        Reject
      </button>
    </div>
  );
}

/** Adviser-facing wrapper kept for existing routes. */
export function AdviserNominationReviews() {
  return <NominationReviewQueue />;
}

/** Department Head wrapper kept for the department-head workspace. */
export function DepartmentHeadNominationReviews() {
  return <NominationReviewQueue />;
}
