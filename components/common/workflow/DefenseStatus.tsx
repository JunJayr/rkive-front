import Link from 'next/link';
import { FiArrowRight, FiRefreshCw } from 'react-icons/fi';
import type { StageGate, WorkflowApplication, WorkflowStatus } from '@/redux/features/authApiSlice';
import { StatusBadge } from '../Feedback';
import { card, heading, Cell, Table, Progress, SubmissionHistory, type SubmissionEvent } from './ApplicationLayout';
import { ACTION_LABELS, ApprovalRecordSignatureViewer, FinalSignatureViewer, SignatureViewer } from './ApprovalProgress';
import type { DefenseStage } from './DefenseApplicationForm';

const steps = ['Submitted', 'Adviser Endorsement', 'Panel Approval', 'Department Head Recommendation', 'Dean Approval'];
const nextStages = { concept: 'proposal', proposal: 'final', final: 'manuscript' } as const;

function panelRows(app?: WorkflowApplication) {
  const decisions = new Map(app?.approvals?.filter(item => item.attempt === app.attempt)
    .map(item => [item.faculty_id, item]));
  return (app?.panel ?? []).filter(member => member.position !== 'adviser' && member.faculty_id !== app?.adviser_id)
    .map(member => ({ member, decision: decisions.get(member.faculty_id) }));
}

function completedSteps(app?: WorkflowApplication) {
  if (!app || app.status === 'draft') return 0;
  if (app.status === 'approved') return steps.length;
  const actions = new Set(app.approval_records?.filter(record => record.attempt === app.attempt).map(record => record.action));
  if (app.status === 'recommended' || app.dh_recommended_at || actions.has('dh_recommended') || actions.has('dean_returned')) return 4;
  if (app.panel_review_completed_at || actions.has('dh_returned')) return 3;
  if (app.status === 'submitted' || app.status === 'pending') return 1;
  const voters = panelRows(app);
  if (voters.length && voters.every(({ decision }) => decision?.status === 'approved')) return 3;
  if (app.adviser_endorsed_at || actions.has('adviser_endorsed') || app.status === 'panel_review'
    || app.status === 'adviser_endorsed' || voters.some(({ decision }) => decision && decision.status !== 'pending')) return 2;
  return 1;
}

function submissionEvents(app: WorkflowApplication) {
  const { attempt, application_id: applicationId } = app;
  const events: SubmissionEvent[] = [];
  if (app.submitted_at) events.push({ attempt, time: app.submitted_at, title: 'Application submitted' });
  for (const member of [...(app.panel_history ?? []), ...app.panel]) {
    if (member.position === 'adviser' || member.source === 'roster' || member.source === 'nomination'
      || !member.responded_at || member.response === 'pending') continue;
    events.push({ attempt: member.attempt, time: member.responded_at, title: `${member.position_label} · Invitation ${member.response}`,
      detail: [member.name, member.response_reason].filter(Boolean).join(' · ') });
  }
  for (const record of app.approval_records ?? []) {
    events.push({
      attempt: record.attempt, time: record.created_at, title: ACTION_LABELS[record.action] || record.action,
      detail: [record.actor_name || record.actor, record.comments].filter(Boolean).join(' · '),
      signature: record.has_signature && <ApprovalRecordSignatureViewer applicationId={applicationId} recordId={record.record_id} />,
    });
  }
  for (const decision of app.approvals ?? []) {
    if (decision.status === 'pending') continue;
    events.push({
      attempt: decision.attempt, time: decision.decided_at, title: `Panel · ${decision.status.replaceAll('_', ' ')}`,
      detail: [decision.panelist, decision.comments, decision.reason].filter(Boolean).join(' · '),
      signature: decision.has_signature && <SignatureViewer approvalId={decision.approval_id} />,
    });
  }
  for (const review of app.reviews ?? []) {
    // Modern panel decisions also create a legacy review for the same vote.
    if (!app.submitted_at || app.approvals?.some(decision => decision.attempt === attempt
      && decision.panelist === review.reviewer && decision.status === review.status)) continue;
    events.push({ attempt, time: review.reviewed_at, title: `Review · ${review.status.replaceAll('_', ' ')}`,
      detail: [review.reviewer, review.comments].filter(Boolean).join(' · ') });
  }
  function milestone(action: string, time?: string | null, actor?: string | null) {
    if (!time || app.approval_records?.some(record => record.attempt === attempt && record.action === action)) return;
    events.push({ attempt, time, title: ACTION_LABELS[action], detail: actor });
  }
  milestone('adviser_endorsed', app.adviser_endorsed_at, app.adviser_endorsed_by);
  milestone('dh_recommended', app.dh_recommended_at, app.dh_recommended_by);
  milestone('dean_approved', app.dean_approved_at || app.approved_at, app.dean_approved_by);
  if (app.panel_review_completed_at) events.push({ attempt, time: app.panel_review_completed_at, title: 'Panel review complete' });
  if (app.has_final_signature) events.push({ attempt, time: app.dean_approved_at, title: 'Final signature',
    signature: <FinalSignatureViewer applicationId={applicationId} /> });
  if (app.decision_reason && !events.some(event => event.attempt === attempt && typeof event.detail === 'string'
    && event.detail.includes(app.decision_reason))) {
    events.push({ attempt, title: 'Decision remarks', detail: app.decision_reason });
  }
  return events.sort((a, b) => b.attempt - a.attempt || (Date.parse(b.time || '') || 0) - (Date.parse(a.time || '') || 0));
}

export function DefenseStatus({ app, stage, workflow, gate, refresh }: {
  app?: WorkflowApplication; stage: DefenseStage; workflow?: WorkflowStatus; gate?: StageGate | null; refresh: () => void;
}) {
  const status = app?.status ?? 'draft';
  const completed = completedSteps(app);
  const issue = status === 'rejected' ? 'Declined' : status === 'revision_required' ? 'Revision required' : undefined;
  const next = workflow?.stages.find(item => item.key === nextStages[stage] && item.available);
  const blocked = gate && !gate.satisfied;
  const schedule = app?.schedule;
  const confirmations = app?.panel_confirmations ?? app?.panel_readiness;
  let guidance = [
    'Complete the application and submit it for adviser endorsement.',
    'Your adviser will review the application for endorsement.',
    'Each panelist must approve and sign this defense application.',
    'The Department Head will review the panel approvals and make a recommendation.',
    'The Dean will review the recommendation for final approval.',
    next ? `You can now open ${next.label}.` : 'Review the approved defense details below.',
  ][completed];
  if (blocked) guidance = gate.message;
  else if (issue) guidance = app?.permissions?.can_edit
    ? 'Review the feedback in Submission History and start a revision.'
    : 'The research team must review the feedback and revise the application.';
  else if (status === 'draft' && confirmations?.declined?.length) guidance = 'Ask your adviser to replace declined members before submission.';
  else if (status === 'draft' && confirmations?.pending?.length) guidance = 'Wait for the newly assigned panelists to accept before submitting.';
  return (
    <section className={card} aria-labelledby="status-title">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="status-title" className={heading}>Defense Application Status</h2>
          <p className="mt-1 text-xs text-mutedSlate">{app?.submitted_at
            ? `Submitted ${new Date(app.submitted_at).toLocaleDateString(undefined, { dateStyle: 'long' })}` : 'Not yet submitted'}</p>
        </div>
        <div className="flex items-center gap-3">
          {app && <button type="button" className="rk-link p-1" aria-label="Refresh status" onClick={refresh}><FiRefreshCw aria-hidden /></button>}
          <StatusBadge status={status} label={issue || (status === 'draft' ? 'Draft' : undefined)} />
        </div>
      </div>
      <Progress stages={steps} label="Defense application progress" completed={completed} issue={issue} />
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-brandSurface px-4 py-3 text-[13px] text-ink">
        <p className="min-w-0 flex-auto"><strong className="text-brandNavy">Next step: </strong>{guidance}</p>
        {blocked && gate.missing.includes('panel_nomination') && <Link href="/user/panel-nomination" className="rk-link">Open Panel Nomination</Link>}
        {!blocked && status === 'approved' && next && (
          <Link href={next.key === 'manuscript' ? '/user/submit-study' : `/user/defense-application/${next.key}`} className="rk-btn-primary rk-btn-sm">
            {next.key === 'manuscript' ? 'Submit manuscript' : `Go to ${next.label}`} <FiArrowRight aria-hidden />
          </Link>
        )}
      </div>
      <p className="mt-3 text-sm text-ink">{app?.scheduling_status_label || 'Awaiting Adviser Schedule'} · {app?.approval_status_label || 'Draft'}</p>
      {schedule?.status === 'confirmed' && <p className="mt-3 break-words text-sm text-ink">
        <strong>{schedule.published ? 'Confirmed' : 'Provisional'} schedule:</strong> {schedule.date} · {schedule.start_time}–{schedule.end_time} · {schedule.venue_or_link}
      </p>}
      {app && <SubmissionHistory events={submissionEvents(app)} />}
    </section>
  );
}

export function PanelApprovals({ app }: { app?: WorkflowApplication }) {
  const rows = panelRows(app);
  const approved = rows.filter(({ decision }) => decision?.status === 'approved').length;
  return (
    <section className={card} aria-labelledby="panel-status-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className={heading} id="panel-status-title">Panel Approval Status</h2>
        <p aria-live="polite" className="text-[13px] font-semibold text-brandNavy">{approved} of {rows.length} approved</p>
      </div>
      {!rows.length ? <p className="text-sm text-mutedSlate">No assignments for this defense yet.</p> : (
        <Table title="Defense panel approvals" columns={['Faculty Member', 'Role', 'Response Date', 'Status']}>
          {rows.map(({ member, decision }) => {
            const voted = decision && decision.status !== 'pending';
            const date = voted ? decision.decided_at : member.response === 'declined' ? member.responded_at : null;
            const status = voted ? decision.status : member.response === 'declined' ? 'declined' : 'pending';
            const label = voted ? undefined : status === 'declined' ? 'Declined'
              : member.response === 'pending' ? 'Invitation pending'
              : app?.status === 'panel_review' ? 'Approval pending' : 'Awaiting review';
            const reason = member.response === 'declined' ? member.response_reason
              : voted && decision.status !== 'approved' ? decision.reason || decision.comments : '';
            return (
              <tr key={member.assignment_id}>
                <Cell label="Faculty Member"><strong>{member.name}</strong></Cell>
                <Cell label="Role">{member.position_label}</Cell>
                <Cell label="Response Date">{date ? <time dateTime={date}>{new Date(date).toLocaleDateString(undefined, { dateStyle: 'medium' })}</time> : '—'}</Cell>
                <Cell label="Status">
                  <StatusBadge status={status} label={label} />
                  {reason && <p className="mt-1 text-xs text-danger">{reason}</p>}
                </Cell>
              </tr>
            );
          })}
        </Table>
      )}
    </section>
  );
}
