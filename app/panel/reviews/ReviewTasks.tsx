'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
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
  type WorkflowApplication,
} from '@/redux/features/authApiSlice';
import { workflowErrorText } from '@/components/common/workflow/errors';
import ReviewQueue, {
  QueueBadge, usePersistedReviewQueue, type ReviewQueueMessage, type ReviewQueueTab,
} from '@/components/common/workflow/ReviewQueue';
import type { ReviewQueueName } from '@/redux/features/authApiSlice';

type Stage = 'concept' | 'proposal' | 'final';
const queueNames: Record<Stage, ReviewQueueName> = {
  concept: 'concept_defense', proposal: 'proposal_defense', final: 'final_defense',
};
const refresh = { refetchOnMountOrArgChange: true, pollingInterval: 30000 };

type DefenseItem =
  | { kind: 'adviser'; id: string; app: WorkflowApplication; key: string | null; actionable: boolean }
  | { kind: 'panel'; id: string; app: PanelEvaluationPendingRow; key: string | null; actionable: boolean }
  | { kind: 'completed'; id: string; app: PanelEvaluationCompletedRow; key: string | null; actionable: boolean }
  | { kind: 'invitation'; id: string; invitation: PanelInvitation; key: string | null; actionable: boolean };

function stageLabel(stage: string) {
  return { concept: 'Concept Defense', proposal: 'Proposal Defense', final: 'Final Defense' }[stage] ?? stage;
}

function actionBadge(item: DefenseItem) {
  if (item.kind === 'adviser') {
    return item.actionable ? { label: 'Adviser Endorsement', tone: 'gold' as const } : { label: 'Adviser Review Recorded', tone: 'success' as const };
  }
  if (item.kind === 'panel') return { label: 'Panel Review', tone: 'gold' as const };
  if (item.kind === 'completed') return { label: 'Panel Decision Recorded', tone: 'success' as const };
  if (item.invitation.response === 'accepted') return { label: 'Invitation Accepted', tone: 'success' as const };
  if (item.invitation.response === 'declined') return { label: 'Invitation Declined', tone: 'danger' as const };
  return { label: 'Panel Invitation', tone: 'gold' as const };
}

function QueueMeta({ item }: { item: DefenseItem }) {
  const meta = item.kind === 'invitation'
    ? {
      approval_stage_label: item.invitation.application.stage_label || stageLabel(item.invitation.application.stage),
      responsibility: item.actionable ? 'Respond to your panel invitation' : 'Invitation response recorded',
      action_label: item.actionable ? 'Respond to invitation' : 'View application',
    }
    : item.kind === 'adviser'
      ? { approval_stage_label: item.app.approval_stage_label, responsibility: item.app.responsibility, action_label: item.app.action_label }
      : item.kind === 'panel'
        ? { approval_stage_label: item.app.approval_stage_label, responsibility: item.app.responsibility, action_label: item.app.action_label }
        : { approval_stage_label: item.app.approval_stage_label, responsibility: item.app.responsibility, action_label: 'View application' };
  return (
    <dl className="mt-1 grid gap-1 text-xs text-mutedSlate sm:grid-cols-2">
      <div><dt className="inline font-bold text-ink">Approval stage: </dt><dd className="inline">{meta.approval_stage_label || '-'}</dd></div>
      <div><dt className="inline font-bold text-ink">Your responsibility: </dt><dd className="inline">{meta.responsibility || '-'}</dd></div>
      {meta.action_label ? <div><dt className="inline font-bold text-ink">Action: </dt><dd className="inline">{meta.action_label}</dd></div> : null}
    </dl>
  );
}

export function DefenseReviews({ stage, label }: { stage: Stage; label: string }) {
  const queueName = queueNames[stage];
  const adviser = useGetApplicationsQuery({ stage, scope: 'endorsements' }, refresh);
  const panelPending = useGetPanelEvaluationsQuery({ stage, tab: 'pending', full: '1' }, refresh);
  const panelCompleted = useGetPanelEvaluationsQuery({ stage, tab: 'completed', full: '1' }, refresh);
  const invitations = useGetPanelInvitationsQuery({ include_history: true }, refresh);
  const [endorse, { isLoading: endorsing }] = useEndorseApplicationMutation();
  const [respond, { isLoading: responding }] = useRespondAssignmentMutation();
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [tab, setTab] = useState<ReviewQueueTab>('Queue');
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState<ReviewQueueMessage>(null);
  const queue = usePersistedReviewQueue(queueName);

  const items: DefenseItem[] = useMemo(() => {
    const rows: DefenseItem[] = [];
    for (const app of adviser.data ?? []) {
      const actionable = app.action === 'adviser_endorse';
      rows.push({ kind: 'adviser', id: `adviser-${app.application_id}`, app, key: app.review_key ?? null, actionable });
    }
    for (const app of (panelPending.data?.results ?? []) as PanelEvaluationPendingRow[]) {
      rows.push({ kind: 'panel', id: `panel-${app.application_id}`, app, key: app.review_key ?? null, actionable: true });
    }
    for (const app of (panelCompleted.data?.results ?? []) as PanelEvaluationCompletedRow[]) {
      rows.push({ kind: 'completed', id: `completed-${app.evaluation_id}`, app, key: app.review_key ?? null, actionable: false });
    }
    for (const invitation of invitations.data ?? []) {
      if (invitation.nomination_id != null || invitation.application.stage !== stage) continue;
      rows.push({
        kind: 'invitation', id: `invitation-${invitation.assignment_id}`, invitation,
        key: invitation.review_key ?? null,
        actionable: Boolean(invitation.can_respond && invitation.response === 'pending'),
      });
    }
    return rows;
  }, [adviser.data, panelPending.data, panelCompleted.data, invitations.data, stage]);

  const pending = items.filter((item) => item.actionable);
  const reviewed = items.filter((item) => !item.actionable && item.key && !queue.isCleared(item.key));
  const cleared = items.filter((item) => item.key && queue.isCleared(item.key));
  const groups: Record<ReviewQueueTab, DefenseItem[]> = {
    Queue: [...pending, ...reviewed], Pending: pending, Reviewed: reviewed, Cleared: cleared,
  };
  const counts = {
    Queue: groups.Queue.length, Pending: pending.length,
    Reviewed: reviewed.length, Cleared: cleared.length,
  };
  const selectedKeys = cleared
    .map((item) => item.key)
    .filter((key): key is string => Boolean(key))
    .filter((key) => selected.includes(key));

  const decide = async (applicationID: number, endorsed: boolean) => {
    setMessage(null);
    const comments = (notes[applicationID] ?? '').trim();
    if (!endorsed && !comments) {
      setMessage({ tone: 'error', text: 'Comments are required when returning an application.' });
      return;
    }
    try {
      await endorse({ applicationID, endorsed, comments }).unwrap();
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
  const rows = groups[tab];

  const card = (item: DefenseItem) => {
    if (item.kind === 'invitation') {
      return <InvitationCard key={item.id} invitation={item.invitation} busy={responding} onRespond={answer} />;
    }
    const badge = actionBadge(item);
    const app = item.app;
    const id = 'application_id' in app ? app.application_id : null;
    const title = app.research_title || 'Untitled research';
    const proponents = (app.proponents ?? []).map((person) => person.name).filter(Boolean);
    const adviserName = 'adviser_name' in app && app.adviser_name
      ? app.adviser_name
      : 'adviser' in app ? app.adviser : '';
    return (
      <li key={item.id} className="[overflow-wrap:anywhere] px-5 py-5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <QueueBadge label={badge.label} tone={badge.tone} />
              <QueueBadge label={stageLabel(stage)} tone="navy" />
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
            <QueueMeta item={item} />
            {item.kind === 'completed' && !!item.app.decision && (
              <p className="mt-1 text-xs text-mutedSlate">
                Decision: <span className="font-semibold text-ink">{item.app.decision}</span>
                {item.app.reason ? ` - ${item.app.reason}` : ''}
              </p>
            )}
          </div>
        </div>

        {item.kind === 'adviser' && item.actionable && id != null && (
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

        {id != null && item.kind !== 'adviser' && (
          <Link className="rk-btn-primary rk-btn-sm mt-3 inline-flex" href={`/panel/evaluations/${id}`}>
            {item.actionable ? 'Review application' : 'View application'}
          </Link>
        )}
        {item.kind === 'adviser' && id != null && !item.actionable && (
          <Link className="rk-link mt-2 inline-block text-xs" href={`/panel/evaluations/${id}`}>View application</Link>
        )}
      </li>
    );
  };

  return (
    <ReviewQueue
      title={label}
      icon={<ClipboardList size={18} aria-hidden />}
      description="Applications awaiting your endorsement, panel evaluation or invitation response."
      ariaLabel={label}
      counts={counts}
      activeTab={tab}
      onTabChange={(next) => { setTab(next); setSelected([]); setMessage(null); queue.setMessage(null); }}
      onClearReviewed={() => void queue.clear(reviewed.map((item) => item.key).filter((key): key is string => Boolean(key)))}
      onRestoreSelected={() => void queue.restore(selectedKeys)}
      selectedCount={selectedKeys.length}
      clearBusy={queue.busy || endorsing || responding}
      clearDisabled={failed || endorsing || responding}
      loading={loading}
      failed={failed}
      onRetry={() => { void adviser.refetch(); void panelPending.refetch(); void panelCompleted.refetch(); void invitations.refetch(); }}
      message={message ?? queue.message}
      emptyTitle={
        tab === 'Queue' ? `No ${label.toLowerCase()} work in your queue`
          : tab === 'Cleared' ? 'Nothing cleared'
            : tab === 'Reviewed' ? 'Nothing reviewed yet'
              : 'Nothing pending'
      }
      emptyDescription={
        tab === 'Cleared' ? 'Reviewed items you clear appear here and can be restored at any time.'
          : tab === 'Reviewed' ? 'Your endorsements, panel decisions and invitation responses will appear here.'
            : 'New submissions and invitations for this defense stage will appear here.'
      }
    >
      {rows.length > 0 && (
        <ul className="divide-y divide-brandBorder">
          {rows.map((item) => card(item))}
        </ul>
      )}
    </ReviewQueue>
  );
}


