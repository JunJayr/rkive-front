'use client';

import { useState, type ReactNode } from 'react';
import { Eye } from 'lucide-react';
import {
  useDeanFinalApproveApplicationMutation, useRecommendApplicationMutation, type WorkflowApplication,
} from '@/redux/features/authApiSlice';
import ReviewDrawer, { Section } from './ReviewDrawer';
import { DefenseScheduleSection, Documents, Members, Submission, Team } from './ReviewContent';
import { researchFields } from './reviewFilters';

export function panelReviewComplete(application: WorkflowApplication): boolean {
  return Boolean(application.panel_review_completed_at || application.panel_confirmations?.all_approved);
}

export function FacultyDefenseReview({ application: app, role, close, panel, history }: {
  application: WorkflowApplication; role: 'department_head' | 'dean';
  close?: () => void; panel?: ReactNode; history?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('Overview');
  const [recommend] = useRecommendApplicationMutation();
  const [approve] = useDeanFinalApproveApplicationMutation();
  const dean = role === 'dean';
  const ready = dean ? app.permissions?.can_final_approve : app.permissions?.can_recommend;
  const fields = researchFields(app);
  return <>
    {!close && <button type="button" className="rk-btn-secondary rk-btn-sm" onClick={() => { setTab('Overview'); setOpen(true); }}>
      <Eye size={14} aria-hidden /> View Details
    </button>}
    {(open || close) && <ReviewDrawer category={app.stage_label} close={close ?? (() => setOpen(false))}
      item={{ ...fields, kind: role, role: dean ? 'Dean' : 'Department Head', status: app.status,
        id: `${role}-${app.application_id}-${app.attempt}`, outcome: ready ? 'Needs Review' : 'Waiting' }}
      signing="profile" confirmApproval={dean ? 'Give final approval to this defense?' : 'Recommend this defense to the Dean?'}
      decide={ready ? (decision, comments, signature_consent) => (dean ? approve : recommend)({
        applicationID: app.application_id, attempt: app.attempt, approved: decision === 'approved', comments, signature_consent,
      }).unwrap() : undefined}>
      <h3 className="text-lg font-bold text-brandNavy">{fields.title}</h3>
      <div className="flex flex-wrap gap-1 rounded-xl bg-white p-1">{['Overview','Panel','Documents','History'].map(label =>
        <button key={label} aria-pressed={tab === label} onClick={() => setTab(label)}
          className={`grow rounded-lg px-2 py-2 text-xs font-semibold sm:text-sm ${label === tab ? 'bg-brandNavy text-white' : 'text-brandNavy hover:bg-brandSurface'}`}>{label}</button>)}</div>
      {tab === 'Overview' && <>
      {!ready && (dean ? app.status === 'recommended' && app.dh_recommended_at : app.status === 'panel_review' && app.panel_review_completed_at) &&
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">This decision requires another authorized reviewer. Your account cannot approve this application at this stage.</p>}
      <Section title="Approval progress">
        <ol className="space-y-2">{[
          ['Application submitted', app.submitted_at], ['Adviser endorsement', app.adviser_endorsed_at],
          ['Panel review', app.panel_review_completed_at], ['Department Head recommendation', app.dh_recommended_at],
          ['Dean final approval', app.dean_approved_at],
        ].map(([label, date]) => <li className="flex items-center gap-2" key={label}>
          <span className={date ? 'text-success' : 'text-mutedSlate'}>{date ? '✓' : '○'}</span>{label}
          <span className="ml-auto text-xs text-mutedSlate">{date ? new Date(date).toLocaleDateString() : 'Pending'}</span>
        </li>)}</ol>
      </Section>
      <Submission title={fields.title} department={app.department} adviser={app.adviser_name} date={app.submitted_at} />
      <Team leader={app.lead_researcher} email={app.student_email} people={app.proponents} />
      <DefenseScheduleSection app={app} editable={dean && app.schedule?.can_authorize} />
      {!ready && app.decision_reason && <Section title="Remarks">{app.decision_reason}</Section>}
      </>}
      {tab === 'Panel' && <>
        <Members members={app.panel} decisions={app.approvals?.filter(d => d.attempt === app.attempt) ?? []} />
        {panel}
      </>}
      {tab === 'Documents' && <Section title="Signed application">
        {app.signed_form_ready ? <Documents inline file={app.pdf_file} signed={app.application_id}
          path={`application/${app.application_id}/${app.attempt}`} /> : app.signed_form_reason || 'Available after signed final approval.'}
      </Section>}
      {tab === 'History' && <>
        <Section title="Decisions">
          {!app.approvals?.length && !app.approval_records?.length && 'No decisions recorded.'}
          {app.approval_records?.map(r => <p key={r.record_id}>Attempt {r.attempt} · {r.actor_name || r.actor} · {r.action.replaceAll('_',' ')} {r.has_signature && '· Signed'} {r.comments}</p>)}
          {app.approvals?.map(r => <p key={r.approval_id}>Attempt {r.attempt} · {r.panelist} · {r.status.replaceAll('_',' ')} {r.has_signature && '· Signed'} {r.comments}</p>)}
        </Section>
        {history}
      </>}
    </ReviewDrawer>}
  </>;
}
