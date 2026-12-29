'use client';

import { useState } from 'react';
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

export function FacultyDefenseReview({ application: app, role }: {
  application: WorkflowApplication; role: 'department_head' | 'dean';
}) {
  const [open, setOpen] = useState(false);
  const [recommend] = useRecommendApplicationMutation();
  const [approve] = useDeanFinalApproveApplicationMutation();
  const dean = role === 'dean';
  const ready = dean ? app.permissions?.can_final_approve : app.permissions?.can_recommend;
  const fields = researchFields(app);
  return <>
    <button type="button" className="rk-btn-secondary rk-btn-sm" onClick={() => setOpen(true)}>
      <Eye size={14} aria-hidden /> View Details
    </button>
    {open && <ReviewDrawer category={app.stage_label} close={() => setOpen(false)}
      item={{ ...fields, kind: role, role: dean ? 'Dean' : 'Department Head', status: app.status,
        id: `${role}-${app.application_id}-${app.attempt}`, outcome: ready ? 'Needs Review' : 'Waiting' }}
      signing="profile" confirmApproval={dean ? 'Give final approval to this defense?' : 'Recommend this defense to the Dean?'}
      decide={ready ? (decision, comments, signature_consent) => (dean ? approve : recommend)({
        applicationID: app.application_id, attempt: app.attempt, approved: decision === 'approved', comments, signature_consent,
      }).unwrap() : undefined}>
      {!ready && (dean ? app.status === 'recommended' && app.dh_recommended_at : app.status === 'panel_review' && app.panel_review_completed_at) &&
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">This decision requires another authorized reviewer. Your account cannot approve this application at this stage.</p>}
      <Submission title={fields.title} department={app.department} adviser={app.adviser_name} date={app.submitted_at}>
        {app.signed_form_ready && <Documents inline file={app.pdf_file} signed={app.application_id}
          path={`application/${app.application_id}/${app.attempt}`} />}
      </Submission>
      <Team leader={app.lead_researcher} email={app.student_email} people={app.proponents} />
      <Members members={app.panel} decisions={app.approvals?.filter(d => d.attempt === app.attempt) ?? []} />
      <DefenseScheduleSection app={app} editable={dean && app.schedule?.can_authorize} />
      {!ready && app.decision_reason && <Section title="Remarks">{app.decision_reason}</Section>}
    </ReviewDrawer>}
  </>;
}
