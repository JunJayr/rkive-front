'use client';

import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'react-toastify';
import { ClipboardList } from 'lucide-react';

import InvitationCard from '@/components/common/panel/InvitationCard';
import {
  useEndorseApplicationMutation,
  useGetApplicationsQuery,
  useGetPanelEvaluationsQuery,
  useGetPanelInvitationsQuery,
  useRespondAssignmentMutation,
  type PanelEvaluationCompletedRow,
  type PanelEvaluationPendingRow,
  type PanelInvitation,
} from '@/redux/features/authApiSlice';
import { workflowErrorText } from '@/components/common/workflow/errors';
import ReviewQueue, {
  DecisionHistory, PersonalBadge, QueueBadge, ReviewDetails, type ReviewQueueMessage,
} from '@/components/common/workflow/ReviewQueue';
import { decisionOutcome, endorsementOutcome, invitationItem, researchFields } from '@/components/common/workflow/reviewFilters';

type Stage = 'concept' | 'proposal' | 'final';
const refresh = { refetchOnMountOrArgChange: true, pollingInterval: 30000 };

export function DefenseReviews({ stage, label }: { stage: Stage; label: string }) {
  const adviser = useGetApplicationsQuery({ stage, scope: 'endorsements' }, refresh);
  const panelPending = useGetPanelEvaluationsQuery({ stage, tab: 'pending', full: '1' }, refresh);
  const panelCompleted = useGetPanelEvaluationsQuery({ stage, tab: 'completed', full: '1' }, refresh);
  const invitations = useGetPanelInvitationsQuery({ include_history: true }, refresh);
  const [endorse, { isLoading: endorsing }] = useEndorseApplicationMutation();
  const [respond, { isLoading: responding }] = useRespondAssignmentMutation();
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [message, setMessage] = useState<ReviewQueueMessage>(null);
  const items = [
    ...(adviser.data ?? []).map(app => ({
      ...researchFields(app), kind: 'adviser' as const, id: `adviser-${app.application_id}-${app.attempt}`,
      app, outcome: endorsementOutcome(app),
    })),
    ...((panelPending.data?.results ?? []) as PanelEvaluationPendingRow[]).map(app => ({
      ...researchFields(app), kind: 'panel' as const, id: `panel-${app.application_id}-${app.attempt}`,
      app, outcome: 'Needs Review' as const,
    })),
    ...((panelCompleted.data?.results ?? []) as PanelEvaluationCompletedRow[]).map(app => ({
      ...researchFields(app), kind: 'completed' as const, id: `completed-${app.evaluation_id}`,
      app, outcome: decisionOutcome(app.decision), date: app.decided_at ?? app.submitted_at,
    })),
    ...(invitations.data ?? []).filter(row => row.nomination_id == null && row.application.stage === stage).map(invitationItem),
  ];

  const decide = async (applicationID: number, endorsed: boolean) => {
    setMessage(null);
    const comments = (notes[applicationID] ?? '').trim();
    if (!endorsed && !comments) {
      setMessage({ tone: 'error', text: 'Comments are required when returning an application.' });
      return;
    }
    try {
      await endorse({ applicationID, endorsed, comments }).unwrap();
      setNotes(prev => ({ ...prev, [applicationID]: '' }));
      setMessage({ tone: 'success', text: endorsed ? 'Application endorsed for panel review.' : 'Application returned to the student.' });
      await adviser.refetch();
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

  const loading = adviser.isLoading || panelPending.isLoading || panelCompleted.isLoading || invitations.isLoading;
  const failed = adviser.isError || panelPending.isError || panelCompleted.isError || invitations.isError;
  const card = (item: typeof items[number]) => {
    if (item.kind === 'invitation') {
      return <InvitationCard key={item.id} invitation={item.invitation} busy={responding} onRespond={answer} />;
    }
    const actionable = item.outcome === 'Needs Review';
    const app = item.app;
    const id = app.application_id;
    const title = app.research_title || 'Untitled research';
    const proponents = (app.proponents ?? []).map((person) => person.name).filter(Boolean);
    const adviserName = 'adviser_name' in app && app.adviser_name
      ? app.adviser_name
      : 'adviser' in app ? app.adviser : '';
    return (
      <li key={`${item.id}-${item.outcome}`} className="[overflow-wrap:anywhere] px-5 py-5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <PersonalBadge outcome={item.outcome} positive={item.kind === 'adviser' ? 'Endorsed' : 'Approved'} />
              <QueueBadge label={item.kind === 'adviser' ? 'Adviser Endorsement' : 'Panel Review'} tone="navy" />
              <QueueBadge label={`Overall: ${app.approval_stage_label || app.status.replaceAll('_', ' ')}`} />
              {item.kind === 'panel' && item.app.position_label ? <QueueBadge label={item.app.position_label} /> : null}
            </div>
            <h3 className="mt-2 font-sans text-[15px] font-bold text-ink">{title}</h3>
            <dl className="mt-1 grid gap-1 text-xs text-mutedSlate sm:grid-cols-2">
              <div><dt className="inline font-bold text-ink">Lead researcher: </dt><dd className="inline">{app.lead_researcher || '-'}</dd></div>
              <div><dt className="inline font-bold text-ink">Department: </dt><dd className="inline">{app.department || '-'}</dd></div>
              <div><dt className="inline font-bold text-ink">Adviser: </dt><dd className="inline">{adviserName || '-'}</dd></div>
              <div><dt className="inline font-bold text-ink">Submitted: </dt><dd className="inline">{app.submitted_at ? new Date(app.submitted_at).toLocaleString('en-PH') : '-'}</dd></div>
              {proponents.length ? <div className="sm:col-span-2"><dt className="inline font-bold text-ink">Proponents: </dt><dd className="inline">{proponents.join(', ')}</dd></div> : null}
            </dl>
          </div>
        </div>
        {item.kind === 'panel' ? (
          <Link className="rk-btn-primary rk-btn-sm mt-3 inline-flex" href={`/panel/evaluations/${id}`}>Review</Link>
        ) : <ReviewDetails actionable={actionable}>
          {item.kind === 'completed' && <div className="space-y-1 text-sm text-mutedSlate">
            <p>Your decision: {item.app.decision.replaceAll('_', ' ')} · Attempt {item.app.attempt}</p>
            {item.app.reason && <p>Reason: {item.app.reason}</p>}
            {item.app.comments && <p>Comments: {item.app.comments}</p>}
          </div>}
          {item.kind === 'adviser' && <DecisionHistory reviews={item.app.my_reviews} endorsement />}
          {item.kind === 'adviser' && item.app.decision_reason && item.app.decision_reason !== item.app.my_reviews?.[0]?.reason &&
            <p className="text-sm text-mutedSlate">Overall decision reason: {item.app.decision_reason}</p>}
          {id != null && <Link className="rk-link text-xs" href={`/panel/evaluations/${id}`}>View application</Link>}
        {item.kind === 'adviser' && actionable && id != null && (
          <div className="mt-3 max-w-2xl space-y-2">
            <label className="rk-label" htmlFor={`notes-${id}`}>Comments (required to return)</label>
            <textarea id={`notes-${id}`} className="rk-textarea" rows={2} value={notes[id] || ''}
              onChange={(event) => setNotes({ ...notes, [id]: event.target.value })} />
            <div className="flex flex-wrap gap-2">
              <button className="rk-btn-success rk-btn-sm" disabled={endorsing} onClick={() => void decide(id, true)}>Endorse</button>
              <button className="rk-btn-secondary rk-btn-sm" disabled={endorsing || !notes[id]?.trim()} onClick={() => void decide(id, false)}>Return for revision</button>
            </div>
          </div>
        )}

        </ReviewDetails>}
      </li>
    );
  };

  return (
    <ReviewQueue
      title={label}
      icon={<ClipboardList size={18} aria-hidden />}
      description="Applications awaiting your endorsement, panel evaluation or invitation response."
      items={items} loading={loading} failed={failed} message={message}
      onRetry={() => { void adviser.refetch(); void panelPending.refetch(); void panelCompleted.refetch(); void invitations.refetch(); }}
    >
      {card}
    </ReviewQueue>
  );
}


