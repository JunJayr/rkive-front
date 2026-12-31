'use client';

import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { emptySchedule, ScheduleFields, scheduleSummary, useScheduleCheck } from '@/components/common/workflow/DefenseScheduleFields';
import { ActionSpinner, Notice } from '@/components/common/Feedback';

import {
  useDecideApplicationMutation, useEndorseApplicationMutation,
  useGetApplicationQuery, useGetApplicationsQuery, useGetPanelEvaluationsQuery,
  useGetPanelRegistrationQuery, useGetUserProfileQuery,
  type PanelEvaluationCompletedRow, type PanelEvaluationPendingRow, type WorkflowApplication,
} from '@/redux/features/authApiSlice';
import ReviewQueue from '@/components/common/workflow/ReviewQueue';
import ReviewDrawer, { Section, type DrawerProps } from '@/components/common/workflow/ReviewDrawer';
import { DefenseScheduleSection, Documents, Members, Submission, Team } from '@/components/common/workflow/ReviewContent';
import { formatDateTime, workflowErrorText } from '@/components/common/workflow/errors';
import { decisionOutcome, endorsementOutcome, researchFields } from '@/components/common/workflow/reviewFilters';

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
  const app = detail.currentData?.attempt === summary.attempt ? detail.currentData : undefined;
  const decisions = app?.approvals?.filter(d => d.attempt === summary.attempt) ?? [];
  const mine = decisions.find(d => d.faculty_id === profile.data?.faculty_id);
  const eligible = registration.data?.eligible ?? registration.data?.status === 'approved';
  const canAct = app && pending && (adviser ? app.action === 'adviser_endorse'
    : app.action === 'panel_evaluate' && eligible && (!mine || mine.status === 'pending'));
  const pastReview = 'decision' in summary && !decisions.some(d => d.approval_id === summary.evaluation_id) ? summary : null;
  const loading = detail.isLoading || registration.isLoading || profile.isLoading;
  return <ReviewDrawer {...props} signing="panel"
    beforeActions={adviser && canAct && <Section title="Defense Schedule">
      <ScheduleFields application={id!} value={schedule} change={setSchedule} warning={warning} />
    </Section>}
    blockApproval={adviser ? warning : undefined}
    confirmApproval={adviser ? `Endorse this defense for ${scheduleSummary(schedule)}?` : `Approve "${item.title}"?`}
    decide={canAct ? (decision, reason, signature_consent) => adviser
      ? endorse({ signature_consent, applicationID: app.application_id, attempt: app.attempt, stage: app.stage,
          schedule: decision === 'approved' ? schedule : undefined, endorsed: decision === 'approved', comments: reason }).unwrap()
      : record({ signature_consent, applicationID: app.application_id, attempt: app.attempt, comments: decision === 'approved' ? reason : '', reason: decision === 'approved' ? '' : reason,
        decision: decision === 'approved' ? 'approve' : decision === 'rejected' ? 'reject' : 'revision' }).unwrap() : undefined}>
    <Submission title={item.title} department={item.department} adviser={summary.adviser_name}
      date={summary.submitted_at}>
      {app?.signed_form_ready && <Documents inline key={app.pdf_file} path={`application/${app.application_id}/${app.attempt}`} file={app.pdf_file} />}
    </Submission>
    <Team leader={summary.lead_researcher} email={summary.student_email} people={summary.proponents} />
    {loading ? <ActionSpinner label="Loading defense details" /> : detail.isError ?
      <Notice title="The full application is unavailable" tone="error" message={workflowErrorText(detail.error)} onRetry={detail.refetch} />
      : pending && !canAct && <Notice title={!adviser && !eligible ? 'Approved panel registration required' : 'This request is no longer awaiting your review'} tone="error" />}
    {app && <>
      <Members members={app.panel} decisions={decisions} />
      {!(adviser && canAct) && <DefenseScheduleSection app={app} editable={adviser} />}
    </>}
    {pastReview && !loading ? <Section title="Remarks">
      <p>{pastReview.decision.replaceAll('_', ' ')} · {formatDateTime(pastReview.decided_at)}</p>
      {pastReview.reason && <p>{pastReview.reason}</p>}
      {pastReview.comments && <p>{pastReview.comments}</p>}
    </Section> : !pending && app?.decision_reason && !decisions.some(d => d.reason === app.decision_reason)
      ? <Section title="Remarks">{app.decision_reason}</Section> : null}
  </ReviewDrawer>;
}

export function DefenseReviews({ stage, label }: { stage: Stage; label: string }) {
  const adviser = useGetApplicationsQuery({ stage, scope: 'endorsements' }, refresh);
  const panel = useGetPanelEvaluationsQuery({ stage, tab: 'pending', full: '1' }, refresh);
  const completed = useGetPanelEvaluationsQuery({ stage, tab: 'completed', full: '1' }, refresh);
  const target = useSearchParams().get('request');
  const queries = [adviser, panel, completed];
  const items = [
    ...(adviser.currentData ?? []).map(app => ({
      ...researchFields(app), kind: 'adviser' as const, id: `adviser-${app.application_id}-${app.attempt}`,
      app, outcome: endorsementOutcome(app), role: 'Adviser', token: app.review_token, status: app.status,
    })),
    ...(panel.currentData?.tab === 'pending' ? panel.currentData.results : []).map(app => ({
      ...researchFields(app), kind: 'panel' as const, id: `panel-${app.application_id}-${app.attempt}`,
      app, outcome: 'Needs Review' as const, role: 'Panel', status: app.status,
    })),
    ...(completed.currentData?.tab === 'completed' ? completed.currentData.results : []).map(app => ({
      ...researchFields(app), kind: 'completed' as const, id: `completed-${app.evaluation_id}`,
      app, outcome: decisionOutcome(app.decision), date: app.decided_at ?? app.submitted_at,
      role: 'Panel', token: app.review_token, status: app.status,
    })),
  ];
  return <ReviewQueue initialSelection={target} title={label} icon={<ClipboardList size={18} aria-hidden />} items={items}
    description="Endorse your advisees’ applications or review defenses assigned to you as a panelist."
    loading={queries.some(q => q.isLoading)} failed={queries.some(q => q.isError)}
    onRetry={() => queries.forEach(q => void q.refetch())}>
    {(item, close) => <DefenseDrawer key={`${item.app.application_id}-${item.app.attempt}`} item={item} category={label} summary={item.app} close={close} />}
  </ReviewQueue>;
}
