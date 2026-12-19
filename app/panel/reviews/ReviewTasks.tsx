'use client';

import Link from 'next/link';
import { useState } from 'react';
import { emptySchedule, ScheduleActions, ScheduleFields, scheduleSummary, useScheduleCheck } from '@/components/common/workflow/DefenseScheduleFields';
import { ClipboardList } from 'lucide-react';
import { ActionSpinner, Notice } from '@/components/common/Feedback';
import { InvitationDrawer } from '@/components/common/panel/InvitationCard';
import {
  useAttachSignatureMutation, useDecideApplicationMutation, useEndorseApplicationMutation,
  useGetApplicationQuery, useGetApplicationsQuery, useGetPanelEvaluationsQuery,
  useGetPanelInvitationsQuery, useGetPanelRegistrationQuery, useGetUserProfileQuery,
  type PanelEvaluationCompletedRow, type PanelEvaluationPendingRow, type WorkflowApplication,
} from '@/redux/features/authApiSlice';
import ReviewQueue from '@/components/common/workflow/ReviewQueue';
import ReviewDrawer, { Section, type DrawerProps } from '@/components/common/workflow/ReviewDrawer';
import { Documents, Members, Submission, Team } from '@/components/common/workflow/ReviewContent';
import { REGISTERED_SIGNATURE_NOTICE } from '@/components/common/workflow/Registrations';
import { formatDateTime, workflowErrorText } from '@/components/common/workflow/errors';
import { decisionOutcome, endorsementOutcome, invitationItem, researchFields } from '@/components/common/workflow/reviewFilters';

type Stage = 'concept' | 'proposal' | 'final';
const refresh = { refetchOnMountOrArgChange: true, pollingInterval: 30000 };
type Summary = WorkflowApplication | PanelEvaluationCompletedRow | PanelEvaluationPendingRow;

function DefenseDrawer({ summary, ...props }: DrawerProps & { summary: Summary }) {
  const { item } = props;
  const id = summary.application_id;
  const adviser = item.kind === 'adviser';
  const pending = item.outcome === 'Needs Review';
  const detail = useGetApplicationQuery(id!, { skip: !id, ...refresh });
  const registration = useGetPanelRegistrationQuery(undefined, { skip: !pending || adviser });
  const profile = useGetUserProfileQuery(undefined, { skip: !pending || adviser });
  const [endorse] = useEndorseApplicationMutation();
  const [schedule, setSchedule] = useState(emptySchedule);
  const warning = useScheduleCheck(id!, schedule, adviser && pending);
  const [record] = useDecideApplicationMutation();
  const [attach, attachment] = useAttachSignatureMutation();
  const app = detail.currentData?.attempt === summary.attempt ? detail.currentData : undefined;
  const decisions = app?.approvals?.filter(d => d.attempt === summary.attempt) ?? [];
  const mine = decisions.find(d => d.faculty_id === profile.data?.faculty_id);
  const eligible = registration.data?.eligible ?? registration.data?.status === 'approved';
  const canAct = app && pending && (adviser ? app.action === 'adviser_endorse'
    : app.action === 'panel_evaluate' && eligible && (!mine || mine.status === 'pending'));
  const signed = mine?.has_signature || attachment.isSuccess;
  const signatureReady = signed || registration.data?.has_signature;
  const records = app?.approval_records ?? [];
  const pastReview = 'decision' in summary && !decisions.some(d => d.approval_id === summary.evaluation_id) ? summary : null;
  const loading = detail.isLoading || registration.isLoading || profile.isLoading;
  return <ReviewDrawer {...props} busy={attachment.isLoading}
    beforeActions={adviser && canAct && <Section title="Defense Schedule">
      <ScheduleFields value={schedule} change={setSchedule} warning={warning} />
    </Section>}
    blockApproval={adviser ? warning : !signatureReady ? 'Save your signature in Account settings before approving.' : undefined}
    confirmApproval={`${adviser ? scheduleSummary(schedule) + '. ' : ''}Your saved signature will be attached to "${item.title}". This decision is final for this attempt.`}
    decide={canAct ? (decision, reason, comments) => adviser
      ? endorse({ applicationID: app.application_id, attempt: app.attempt, stage: app.stage,
          schedule: decision === 'approved' ? schedule : undefined, endorsed: decision === 'approved', comments: reason }).unwrap()
      : record({ applicationID: app.application_id, attempt: app.attempt, comments, reason: decision === 'approved' ? '' : reason,
        decision: decision === 'approved' ? 'approve' : decision === 'rejected' ? 'reject' : 'revision' }).unwrap() : undefined}>
    <Submission title={item.title} department={item.department} adviser={summary.adviser_name}
      date={summary.submitted_at} attempt={summary.attempt}>
      {app?.datetime_defense && <p>{app.schedule?.published ? 'Defense' : 'Provisional defense'}: {app.datetime_defense} {app.place_defense}</p>}
      {app?.schedule?.can_reschedule && <ScheduleActions key={app.schedule.schedule_id} schedule={app.schedule} />}
    </Submission>
    <Team leader={summary.lead_researcher} email={summary.student_email} people={summary.proponents} />
    {loading ? <ActionSpinner label="Loading defense details" /> : detail.isError ?
      <Notice title="The full application is unavailable" tone="error" message={workflowErrorText(detail.error)} onRetry={detail.refetch} />
      : pending && !canAct && <Notice title={!adviser && !eligible ? 'Approved panel registration required' : 'This attempt is no longer awaiting your review'} tone="error" />}
    {pastReview && !loading && <Section title="Your decision">
      <p>{pastReview.decision.replaceAll('_', ' ')} · {formatDateTime(pastReview.decided_at)}</p>
      {pastReview.reason && <p>Reason: {pastReview.reason}</p>}
      {pastReview.comments && <p>{pastReview.comments}</p>}
      {pastReview.has_signature && <p>Signature attached</p>}
    </Section>}
    {app && <>
      <Members members={app.panel} decisions={decisions} />
      {app.signed_form_ready && <Documents key={app.pdf_file} path={`application/${app.application_id}/${app.attempt}`} file={app.pdf_file} />}
      <Section title="Approval timeline">
        {app.approval_stage_label && <p className="font-semibold text-brandNavy">{app.approval_stage_label}</p>}
        {[...records].reverse().map(rec => <div key={rec.record_id} className="border-l-2 border-brandGold pl-3">
          <p className="font-semibold capitalize text-ink">{rec.action.replaceAll('_', ' ').replace(/^dh /, 'Department Head ')}</p>
          <p>{[rec.actor_name || rec.actor, formatDateTime(rec.created_at), `Attempt ${rec.attempt}`, rec.has_signature && 'Signed'].filter(Boolean).join(' · ')}</p>
          {rec.comments && <p className="whitespace-pre-wrap">{rec.comments}</p>}
        </div>)}
        {app.decision_reason && !records.some(rec => rec.comments === app.decision_reason) &&
          !decisions.some(d => d.reason === app.decision_reason) && <p>Reason: {app.decision_reason}</p>}
      </Section>
      {canAct && <Section title="Your signature">
        <p>{adviser ? 'Endorsing snapshots your saved profile signature for this attempt.' : REGISTERED_SIGNATURE_NOTICE}</p>
        {!adviser && (signed ? <p className="font-semibold text-success">Signature attached</p>
          : signatureReady ? <button className="rk-btn-secondary rk-btn-sm" disabled={attachment.isLoading}
            onClick={() => attach({ applicationID: app.application_id })}>Attach my saved signature</button>
          : <Link className="rk-link" href="/panel/settings">Add signature in Account settings</Link>)}
        {attachment.error && <p className="text-danger" role="alert">{workflowErrorText(attachment.error)}</p>}
      </Section>}
    </>}
  </ReviewDrawer>;
}

export function DefenseReviews({ stage, label }: { stage: Stage; label: string }) {
  const adviser = useGetApplicationsQuery({ stage, scope: 'endorsements' }, refresh);
  const panel = useGetPanelEvaluationsQuery({ stage, tab: 'pending', full: '1' }, refresh);
  const completed = useGetPanelEvaluationsQuery({ stage, tab: 'completed', full: '1' }, refresh);
  const invitations = useGetPanelInvitationsQuery({ include_history: true }, refresh);
  const queries = [adviser, panel, completed, invitations];
  const items = [
    ...(adviser.currentData ?? []).map(app => ({
      ...researchFields(app), kind: 'adviser' as const, id: `adviser-${app.application_id}-${app.attempt}`,
      app, outcome: endorsementOutcome(app), role: 'Adviser endorsement', token: app.review_token, status: app.status,
    })),
    ...(panel.currentData?.tab === 'pending' ? panel.currentData.results : []).map(app => ({
      ...researchFields(app), kind: 'panel' as const, id: `panel-${app.application_id}-${app.attempt}`,
      app, outcome: 'Needs Review' as const, role: app.position_label || 'Panel review', status: app.status,
    })),
    ...(completed.currentData?.tab === 'completed' ? completed.currentData.results : []).map(app => ({
      ...researchFields(app), kind: 'completed' as const, id: `completed-${app.evaluation_id}`,
      app, outcome: decisionOutcome(app.decision), date: app.decided_at ?? app.submitted_at,
      role: `Panel review · Attempt ${app.attempt}`, token: app.review_token, status: app.status,
    })),
    ...(invitations.currentData ?? []).filter(row => row.nomination_id == null && row.application.stage === stage
      && row.position !== 'adviser' && row.response !== 'accepted').map(invitationItem),
  ];
  return <ReviewQueue title={label} icon={<ClipboardList size={18} aria-hidden />} items={items}
    description="Endorse your advisees’ applications or review defenses assigned to you as a panelist."
    loading={queries.some(q => q.isLoading)} failed={queries.some(q => q.isError)}
    onRetry={() => queries.forEach(q => void q.refetch())}>
    {(item, close) => item.kind === 'invitation' ? <InvitationDrawer invitation={item.invitation} close={close} />
      : <DefenseDrawer key={`${item.app.application_id}-${item.app.attempt}`} item={item} category={label} summary={item.app} close={close} />}
  </ReviewQueue>;
}
