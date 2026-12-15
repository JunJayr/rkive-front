'use client';

import { useState } from 'react';
import { FiCheckCircle, FiUsers } from 'react-icons/fi';

import { ActionSpinner, EmptyState, Notice, StatusBadge } from '@/components/common/Feedback';
import {
  useAssignPanelistMutation,
  useGetFacultyQuery,
  useGetPanelNominationsQuery,
  useReviewNominationAsAdviserMutation,
  useReviewNominationAsDepartmentHeadMutation,
  type PanelNomination,
  type RegistrationDecision,
} from '@/redux/features/authApiSlice';
import { formatDateTime, workflowErrorText, workflowInputClass } from './errors';
import StageStepper, { type StageStep } from './StageStepper';

type NoticeState = { tone: 'success' | 'error'; text: string } | null;

const labelClass = 'rk-label';

export const NOMINATION_STAGE_LABELS: Array<{ status: string; label: string }> = [
  { status: 'submitted', label: '1 · Student submitted' },
  { status: 'adviser_approved', label: '2 · Adviser approved' },
  { status: 'panel_invited', label: '3 · Panel invitations sent' },
  { status: 'approved', label: '4 · Department Head final approval' },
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
          A panelist declined — a replacement is required before final approval.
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
            <span className="text-mutedSlate/70"> · {member.position_label}</span>
            {member.response_reason ? <span className="block text-[#9c2b2b]">Reason: {member.response_reason}</span> : null}
            {member.responded_at ? <span className="block text-mutedSlate/70">{formatDateTime(member.responded_at)}</span> : null}
          </span>
          <StatusBadge status={member.response} />
        </li>
      ))}
    </ul>
  );
}

function ReviewControls({
  busy,
  onDecide,
}: {
  busy: boolean;
  onDecide: (decision: RegistrationDecision) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy} onClick={() => onDecide('approved')} className="rk-btn-success rk-btn-sm disabled:opacity-50">Approve</button>
      <button type="button" disabled={busy} onClick={() => onDecide('revision_required')} className="rk-btn-amber rk-btn-sm disabled:opacity-50">Request revision</button>
      <button type="button" disabled={busy} onClick={() => onDecide('rejected')} className="rk-btn-danger-outline rk-btn-sm disabled:opacity-50">Reject</button>
    </div>
  );
}

/** Adviser step (step 2 of the nomination sequence). Backend enforces that
 * only the nominated Adviser may submit this review. */
export function AdviserNominationReviews() {
  const { data: nominations = [], isLoading, refetch } = useGetPanelNominationsQuery();
  const [review, { isLoading: reviewing }] = useReviewNominationAsAdviserMutation();
  const [comments, setComments] = useState<Record<number, string>>({});
  const [notice, setNotice] = useState<NoticeState>(null);

  const pending = nominations.filter((n) => ['submitted', 'pending'].includes(n.status));

  const decide = async (nomination: PanelNomination, decision: RegistrationDecision) => {
    setNotice(null);
    const text = (comments[nomination.nomination_id] ?? '').trim();
    if (decision !== 'approved' && !text) {
      setNotice({ tone: 'error', text: 'A reason is required when rejecting or requesting revision.' });
      return;
    }
    try {
      await review({ nomination_id: nomination.nomination_id, decision, comments: text }).unwrap();
      setNotice({ tone: 'success', text: decision === 'approved' ? 'Nomination approved. Panel invitations have been sent.' : `Nomination ${decision.replace('_', ' ')}.` });
      await refetch();
    } catch (error) {
      setNotice({ tone: 'error', text: workflowErrorText(error) });
    }
  };

  return (
    <section className="rk-card space-y-4 p-5 sm:p-6" aria-label="Adviser nomination reviews">
      <div>
        <h3 className="flex items-center gap-2 font-sans text-base font-bold text-ink"><FiUserCheckIcon aria-hidden /> Nominations awaiting Adviser review</h3>
        <p className="mt-1 text-xs leading-5 text-mutedSlate">
          Step 2 of the nomination sequence. Approving sends panel invitations (step 3); the
          Department Head gives final approval (step 4) after panelists respond.
        </p>
      </div>
      {isLoading ? <ActionSpinner label="Loading nominations" /> : pending.length === 0 ? (
        <EmptyState title="No nominations awaiting your review" description="Nominations where you are the nominated Adviser will appear here." />
      ) : (
        <ul className="space-y-3">
          {pending.map((nomination) => (
            <li key={nomination.nomination_id} className="rounded-xl border border-brandBorder bg-brandSurface/60 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-ink">{nomination.research_title || 'Untitled research'}</p>
                  <p className="mt-0.5 text-xs text-mutedSlate">
                    Nomination #{nomination.nomination_id} · {nomination.department || 'No department'} · Submitted {formatDateTime(nomination.submitted_at)}
                  </p>
                </div>
                <StatusBadge status={nomination.status} />
              </div>
              <div className="mt-3"><NominationStageTracker nomination={nomination} /></div>
              {!!nomination.faculty_roster?.length && (
                <p className="mt-2 text-xs text-mutedSlate">
                  Nominated roster: {nomination.faculty_roster.map((m) => `${m.name} (${m.label || m.role})`).join('; ')}
                </p>
              )}
              <div className="mt-3"><InvitationList nomination={nomination} /></div>
              <label htmlFor={`adviser-nomination-${nomination.nomination_id}`} className={`${labelClass} mt-3`}>Comments (required to reject / request revision)</label>
              <textarea
                id={`adviser-nomination-${nomination.nomination_id}`}
                value={comments[nomination.nomination_id] ?? ''}
                onChange={(e) => setComments((prev) => ({ ...prev, [nomination.nomination_id]: e.target.value }))}
                rows={2}
                placeholder="Optional approval note, or the reason for returning…"
                className={workflowInputClass}
              />
              <div className="mt-3"><ReviewControls busy={reviewing} onDecide={(d) => void decide(nomination, d)} /></div>
            </li>
          ))}
        </ul>
      )}
      {notice ? <Notice tone={notice.tone} title="Adviser nomination review" message={notice.text} /> : null}
    </section>
  );
}

function FiUserCheckIcon() {
  return <FiCheckCircle />;
}

/** Department Head final step (step 4). Backend only accepts final approval
 * once every invited panelist has accepted and none has declined. */
export function DepartmentHeadNominationReviews() {
  const { data: nominations = [], isLoading, refetch } = useGetPanelNominationsQuery({ scope: 'department' });
  const { data: faculty = [] } = useGetFacultyQuery();
  const [review, { isLoading: reviewing }] = useReviewNominationAsDepartmentHeadMutation();
  const [assignPanelist, { isLoading: assigning }] = useAssignPanelistMutation();
  const [comments, setComments] = useState<Record<number, string>>({});
  const [replacements, setReplacements] = useState<Record<number, string>>({});
  const [notice, setNotice] = useState<NoticeState>(null);

  const replaceDeclined = async (nomination: PanelNomination, assignmentId: number, position: string) => {
    setNotice(null);
    const applicationID = nomination.seeded_application_id;
    const facultyId = Number(replacements[assignmentId] ?? 0);
    if (!applicationID) {
      setNotice({ tone: 'error', text: 'No panel draft is linked to this nomination yet.' });
      return;
    }
    if (!facultyId) {
      setNotice({ tone: 'error', text: 'Select a replacement panelist first.' });
      return;
    }
    try {
      await assignPanelist({
        applicationID,
        faculty_id: facultyId,
        position,
        replace_assignment_id: assignmentId,
      }).unwrap();
      setNotice({ tone: 'success', text: 'Replacement panelist invited. Final approval remains blocked until they accept.' });
      await refetch();
    } catch (error) {
      setNotice({ tone: 'error', text: workflowErrorText(error) });
    }
  };

  const actionable = nominations.filter((n) => ['adviser_approved', 'panel_invited'].includes(n.status));
  const decided = nominations.filter((n) => ['approved', 'rejected', 'revision_required'].includes(n.status));

  const decide = async (nomination: PanelNomination, decision: RegistrationDecision) => {
    setNotice(null);
    const text = (comments[nomination.nomination_id] ?? '').trim();
    if (decision !== 'approved' && !text) {
      setNotice({ tone: 'error', text: 'A reason is required when rejecting or requesting revision.' });
      return;
    }
    try {
      await review({ nomination_id: nomination.nomination_id, decision, comments: text }).unwrap();
      setNotice({ tone: 'success', text: `Department Head decision recorded: ${decision.replace('_', ' ')}.` });
      await refetch();
    } catch (error) {
      setNotice({ tone: 'error', text: workflowErrorText(error) });
    }
  };

  return (
    <section className="rk-card space-y-4 p-5 sm:p-6" aria-label="Department Head nomination reviews">
      <div>
        <h3 className="flex items-center gap-2 font-sans text-base font-bold text-ink"><FiUsers aria-hidden /> Panel nominations — Department Head final approval</h3>
        <p className="mt-1 text-xs leading-5 text-mutedSlate">
          Final step: after Adviser approval and panel invitations. Final approval is only accepted
          by the backend once every invited panelist has accepted and no invitation was declined.
        </p>
      </div>
      {isLoading ? <ActionSpinner label="Loading nominations" /> : actionable.length === 0 ? (
        <EmptyState title="No nominations awaiting final approval" description="Adviser-approved nominations in your department will appear here." />
      ) : (
        <ul className="space-y-3">
          {actionable.map((nomination) => (
            <li key={nomination.nomination_id} className="rounded-xl border border-brandBorder bg-brandSurface/60 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-ink">{nomination.research_title || 'Untitled research'}</p>
                  <p className="mt-0.5 text-xs text-mutedSlate">
                    Nomination #{nomination.nomination_id} · {nomination.department || 'No department'} · Attempt {nomination.attempt}
                    {nomination.adviser_approved_at ? ` · Adviser approved ${formatDateTime(nomination.adviser_approved_at)}${nomination.adviser_approved_by ? ` by ${nomination.adviser_approved_by}` : ''}` : ''}
                  </p>
                </div>
                <StatusBadge status={nomination.status} />
              </div>
              <div className="mt-3"><NominationStageTracker nomination={nomination} /></div>
              <div className="mt-3">
                <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-mutedSlate">Panel invitation responses</p>
                <InvitationList nomination={nomination} />
              </div>
              {nomination.panel_invitations?.filter((i) => i.response === 'declined').map((declined) => {
                const assignedIds = new Set((nomination.panel_invitations ?? []).map((i) => i.faculty_id));
                return (
                  <div key={`replace-${declined.assignment_id}`} className="mt-3 flex flex-wrap items-end gap-2 rounded-xl border border-danger/25 bg-danger/5 p-3">
                    <div className="min-w-[12rem] flex-1">
                      <label htmlFor={`replace-${declined.assignment_id}`} className={labelClass}>
                        Replacement for {declined.name} ({declined.position_label})
                      </label>
                      <select
                        id={`replace-${declined.assignment_id}`}
                        value={replacements[declined.assignment_id] ?? ''}
                        onChange={(e) => setReplacements((prev) => ({ ...prev, [declined.assignment_id]: e.target.value }))}
                        className={workflowInputClass}
                      >
                        <option value="">Select replacement panelist…</option>
                        {faculty
                          .filter((f: any) => !assignedIds.has(f.facultyID))
                          .map((f: any) => (
                            <option key={f.facultyID} value={f.facultyID}>{f.name}{f.department ? ` — ${f.department}` : ''}</option>
                          ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      disabled={assigning || !replacements[declined.assignment_id]}
                      onClick={() => void replaceDeclined(nomination, declined.assignment_id, declined.position)}
                      className="rk-btn-secondary rk-btn-sm disabled:opacity-50"
                    >
                      Send replacement invitation
                    </button>
                    <p className="w-full text-[11px] leading-4 text-mutedSlate">
                      The declined invitation and its reason stay in the history. The replacement must accept before final approval.
                    </p>
                  </div>
                );
              })}
              <label htmlFor={`dh-nomination-${nomination.nomination_id}`} className={`${labelClass} mt-3`}>Comments (required to reject / request revision)</label>
              <textarea
                id={`dh-nomination-${nomination.nomination_id}`}
                value={comments[nomination.nomination_id] ?? ''}
                onChange={(e) => setComments((prev) => ({ ...prev, [nomination.nomination_id]: e.target.value }))}
                rows={2}
                placeholder="Final approval note, or the reason for returning…"
                className={workflowInputClass}
              />
              <div className="mt-3"><ReviewControls busy={reviewing} onDecide={(d) => void decide(nomination, d)} /></div>
            </li>
          ))}
        </ul>
      )}

      {!!decided.length && (
        <div className="border-t border-brandBorder pt-3">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-mutedSlate">Recent Department Head decisions</p>
          <ul className="space-y-1.5 text-xs text-mutedSlate">
            {decided.slice(0, 6).map((n) => (
              <li key={n.nomination_id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-brandSurface px-3 py-2">
                <span>{n.research_title || 'Untitled'} · #{n.nomination_id}{n.department_head_approved_at ? ` · ${formatDateTime(n.department_head_approved_at)}` : ''}{n.decision_reason ? ` — ${n.decision_reason}` : ''}</span>
                <StatusBadge status={n.status} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {notice ? <Notice tone={notice.tone} title="Department Head nomination review" message={notice.text} /> : null}
    </section>
  );
}
