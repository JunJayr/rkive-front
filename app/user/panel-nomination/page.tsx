'use client';

import { Fragment, useEffect } from 'react';
import Link from 'next/link';
import {
  FiArrowLeft, FiArrowRight, FiChevronDown,
  FiFileText, FiSend, FiUser, FiUsers,
} from 'react-icons/fi';
import { useDepartmentOptions, usePanelGeneration } from '@/hooks';
import { Notice, StatusBadge } from '@/components/common/Feedback';
import Sidebar from '@/components/common/Sidebar';
import Spinner from '@/components/common/Spinner';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import { SignedFormActions, SubmissionConfirmation } from '@/components/common/workflow/StudentFormActions';
import { facultyDepartmentValue } from '@/components/common/workflow/facultyGroups';
import Layout from '@/components/utils/Layout';
import { completedSteps, stages, submissionEvents } from './progress';
import { card, heading, disclosure, chevron, Table, Cell, Subheading, Progress, SubmissionHistory, TeamTable, TeamEditor } from '@/components/common/workflow/ApplicationLayout';

type FormState = ReturnType<typeof usePanelGeneration>;

function nextStep(form: FormState) {
  if (form.registrationLoading || !form.registrationApproved) return '';
  switch (form.status) {
    case 'draft': return 'Complete the form and submit it for adviser endorsement.';
    case 'rejected':
    case 'revision_required': return form.nomination?.permissions?.can_edit === false
      ? 'The research group needs to revise the nomination.'
      : 'Review the feedback, update the form and resubmit for adviser endorsement.';
    case 'pending':
    case 'submitted': return 'Panel invitations will be sent once your adviser endorses the nomination.';
    case 'replacement_required': return 'Your adviser has been asked to replace declined panelists. Review the new roster and resubmit when it is ready.';
    case 'approved': return form.conceptAvailable
      ? 'You can now open your Concept Defense application.'
      : 'Download the official form from the Oral Examination Panel below.';
    default: return form.nomination?.ready_for_department_head
      ? 'All invitations have been accepted. The Department Head will review your nomination.'
      : 'Once all panelists accept, the Department Head can give final approval.';
  }
}

function NominationStatus({ form }: { form: FormState }) {
  const { nomination, status, decisionReason, registrationApproved, conceptAvailable } = form;
  const completed = completedSteps(nomination);
  const events = nomination ? submissionEvents(nomination) : [];
  const guidance = nextStep(form);
  return (
    <section className={card} aria-labelledby="status-title">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="status-title" className={heading}>Nomination Status</h2>
          <p className="mt-1 text-xs text-mutedSlate">
            {nomination?.submitted_at
              ? `Submitted ${new Date(nomination.submitted_at).toLocaleDateString(undefined, { dateStyle: 'long' })}`
              : 'Not yet submitted'}
          </p>
        </div>
        <StatusBadge status={status} label={nomination?.status_label || (status === 'draft' ? 'Draft' : undefined)} />
      </div>
      <Progress label="Nomination progress" stages={stages} completed={completed} />
      {guidance && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-brandSurface px-4 py-3 text-[13px] text-ink">
          <p className="min-w-0 flex-auto"><strong className="text-brandNavy">Next step: </strong>{guidance}</p>
          {status === 'approved' && registrationApproved && conceptAvailable && (
            <Link href="/user/defense-application/concept" className="rk-btn-primary rk-btn-sm">
              Go to Concept Defense <FiArrowRight aria-hidden />
            </Link>
          )}
        </div>
      )}
      {decisionReason && <p className="mt-3 break-words text-sm text-danger"><strong>Review comment:</strong> {decisionReason}</p>}
      <SubmissionHistory events={events} />
    </section>
  );
}

function Invitations({ form }: { form: FormState }) {
  const { nomination } = form;
  const invitations = nomination?.panel_invitations ?? [];
  if (!invitations.length) return null;
  const accepted = invitations.filter(member => member.response === 'accepted').length;
  return (
    <section className={card} aria-labelledby="invitation-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="invitation-title" className={heading}>Panel Invitation Status</h2>
        <p aria-live="polite" className="text-[13px] font-semibold text-brandNavy">{accepted} of {invitations.length} accepted</p>
      </div>
      <Table title="Panel invitations" columns={['Panelist', 'Role', 'Responded', 'Status']}>
        {invitations.map(member => {
          const id = member.assignment_id;
          return (
            <Fragment key={id}>
              <tr>
                <Cell label="Panelist"><strong>{member.name || '—'}</strong></Cell>
                <Cell label="Role">{member.position_label || form.roleLabel(member.position)}</Cell>
                <Cell label="Responded">{member.responded_at
                  ? <time dateTime={member.responded_at}>{new Date(member.responded_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}</time>
                  : '—'}</Cell>
                <Cell label="Status"><StatusBadge status={member.response} label={member.response === 'accepted' ? 'Accepted' : member.response === 'declined' ? 'Declined' : 'Pending'} /></Cell>
              </tr>
              {member.response === 'declined' && member.response_reason && (
                <tr>
                  <td colSpan={4}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {member.response_reason && <p className="text-xs text-danger"><strong>Decline reason:</strong> {member.response_reason}</p>}
                    </div>
                  </td>
                </tr>
              )}
            </Fragment>
          );
        })}
      </Table>
    </section>
  );
}

function SubmittedPanel({ form }: { form: FormState }) {
  const { fields, nomination, facultyList, proponents, roleLabel, loadOfficialForm } = form;
  if (!nomination) return null;
  const lead = fields.lead_researcher.trim();
  const people = proponents.filter(person => person.name.trim());
  const leadIndex = people.findIndex(person => person.name.trim().toLowerCase() === lead.toLowerCase());
  if (lead && leadIndex < 0) people.unshift({ id: 0, name: lead, email: nomination.student_email || '' });
  return (
    <details className={`group ${card}`} open>
      <summary className={disclosure}>
        <h2 className={heading}>Oral Examination Panel</h2>
        <FiChevronDown aria-hidden className={chevron} />
      </summary>
      <div className="mt-4 space-y-5 border-t border-brandBorder pt-4">
        <section>
          <Subheading icon={<FiFileText aria-hidden />}>Thesis Information</Subheading>
          <p className="rk-section-title mb-4 break-words">{fields.research_title || '—'}</p>
          <dl className="grid gap-3 text-sm text-ink sm:grid-cols-3">
            {[['Department', fields.department], ['Lead Researcher', lead], ['Contact Number', fields.lead_contactno]].map(([key, value]) => (
              <div key={key}>
                <dt className="mb-1 text-xs font-medium text-mutedSlate">{key}</dt>
                <dd className="break-words font-semibold">{value || '—'}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section>
          <Subheading icon={<FiUsers aria-hidden />}>Research Proponents</Subheading>
          <TeamTable people={people} lead={lead} leadIndex={leadIndex} />
        </section>
        <section>
          <Subheading icon={<FiUser aria-hidden />}>Nominated Adviser and Panel</Subheading>
          <Table title="Nominated adviser and panel" columns={['Role', 'Faculty Member', 'Department']}>
            {nomination.faculty_roster.map(member => {
              const faculty = facultyList.find(person => person.facultyID === member.faculty_id);
              return (
                <tr key={member.role}>
                  <Cell label="Role">{member.label || roleLabel(member.role)}</Cell>
                  <Cell label="Faculty Member"><strong>{member.name || faculty?.name || '—'}</strong></Cell>
                  <Cell label="Department">{(faculty && facultyDepartmentValue(faculty)) || '—'}</Cell>
                </tr>
              );
            })}
          </Table>
        </section>
        {nomination.status === 'approved' && !nomination.signed_form_ready && (
          <p>The signed form requires a recorded signature for every approval.</p>
        )}
        {['submitted', 'pending'].includes(nomination.status) && <SubmissionConfirmation />}
        {nomination.signed_form_ready && (
          <SignedFormActions key={`${nomination.nomination_id}:${nomination.attempt}`}
            load={loadOfficialForm} filename={`panel_nomination_${nomination.nomination_id}.pdf`} />
        )}
      </div>
    </details>
  );
}

function Editor({ form }: { form: FormState }) {
  const {
    fields, changeField, busy, proponents, changeProponent, removeProponent, addProponent,
    roster, roleLabel, facultyList, blockers, handleSubmit, needsRevision,
  } = form;
  const departments = useDepartmentOptions(fields.department);
  const canSubmit = form.nomination?.permissions?.can_submit !== false;
  return (
    <section className={card} aria-labelledby="panel-title">
      <h2 id="panel-title" className={heading}>Oral Examination Panel</h2>
      <form className="mt-4 space-y-5 border-t border-brandBorder pt-4"
        onSubmit={event => {
          event.preventDefault();
          if (canSubmit && !busy && !blockers.length) void handleSubmit();
        }}>
        <section>
          <Subheading icon={<FiFileText aria-hidden />}>Thesis Information</Subheading>
          <label htmlFor="research_title" className="rk-label">Proposed Thesis Title <span className="text-danger">*</span></label>
          <input id="research_title" name="research_title" value={fields.research_title} onChange={changeField}
            required disabled={busy} placeholder="Enter your proposed thesis title" className="rk-input" />
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="department" className="rk-label">Department</label>
              <select id="department" name="department" value={fields.department} onChange={changeField} disabled={busy} className="rk-input">
                <option value="">Select Department</option>
                {departments.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="lead_researcher" className="rk-label">Lead Researcher <span className="text-danger">*</span></label>
              <input id="lead_researcher" name="lead_researcher" value={fields.lead_researcher} onChange={changeField}
                required disabled={busy} placeholder="Full name" className="rk-input" />
            </div>
            <div>
              <label htmlFor="lead_contactno" className="rk-label">Contact Number</label>
              <input id="lead_contactno" name="lead_contactno" type="tel" value={fields.lead_contactno}
                onChange={changeField} disabled={busy} className="rk-input" />
            </div>
          </div>
        </section>
        <TeamEditor title="Research Proponents" {...{ proponents, busy, changeProponent, addProponent, removeProponent }} />
        <section>
          <Subheading icon={<FiUser aria-hidden />}>Nominated Adviser and Panel</Subheading>
          <p className="mb-3 text-xs text-mutedSlate">Your adviser manages this roster. Review the assignments before submitting.</p>
          <Table title="Assigned faculty" columns={['Role', 'Faculty Member', 'Department']}>
            {roster.map(row => {
              const person = facultyList.find(f => String(f.facultyID) === row.faculty_id);
              return <tr key={row.role}>
                <Cell label="Role">{roleLabel(row.role)}</Cell>
                <Cell label="Faculty Member">{person?.name || form.nomination?.faculty_roster.find(m => m.role === row.role)?.name || 'Awaiting assignment'}</Cell>
                <Cell label="Department">{person ? facultyDepartmentValue(person) : '—'}</Cell>
              </tr>;
            })}
          </Table>
        </section>
        {!!blockers.length && (
          <ul className="list-disc space-y-1 rounded-md bg-warning/10 py-3 pl-8 pr-3 text-xs text-[#7c4a08]">
            {blockers.map(item => <li key={item}>{item}</li>)}
          </ul>
        )}
        {canSubmit && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-brandBorder pt-4">
            <button type="button" className="rk-btn-secondary" disabled={busy} onClick={() => void form.handleSaveDraft()}>Save draft</button>
            <button type="submit" disabled={busy || !!blockers.length} className="rk-btn-amber disabled:opacity-50 max-sm:w-full">
              <FiSend aria-hidden /> {needsRevision || form.attempt > 1 ? 'Resubmit' : 'Submit'} Nomination
            </button>
          </div>
        )}
      </form>
    </section>
  );
}

export default function PanelNominationPage() {
  const form = usePanelGeneration();
  const { busy, notice, registrationApproved, registrationLoading, registrationGate, nomination } = form;
  const editable = form.editable && nomination?.permissions?.can_edit !== false;
  useEffect(() => {
    if (!busy) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = overflow; };
  }, [busy]);

  return (
    <Layout>
      <DashboardShell sidebar={<Sidebar />} notificationsHref="/user/notifications" dashboardHref="/user">
        <DashboardHeader eyebrow="Academic workflow · Stage 1" title="Panel Nomination">
          <Link href="/user/defense-application" className="rk-link inline-flex items-center gap-1.5 !text-xs">
            <FiArrowLeft aria-hidden /> All applications
          </Link>
        </DashboardHeader>
        <div className="mx-auto w-full max-w-5xl space-y-4">
          {registrationLoading ? (
            <Notice tone="info" title="Checking academic registration" message="Verifying your registration status…" />
          ) : !registrationApproved && (
            <Notice tone={registrationGate.tone} title={registrationGate.label} message={(
              <>
                <p>{registrationGate.message}</p>
                {registrationGate.reason && <p>Adviser reason: {registrationGate.reason}</p>}
                <Link href="/user/academic-registration" className="rk-link mt-2 inline-flex">
                  {registrationGate.state === 'pending' ? 'View registration status' : 'Complete academic registration'}
                </Link>
              </>
            )} />
          )}
          {notice && <Notice tone={notice.type === 'ok' ? 'success' : 'error'}
            title={notice.type === 'ok' ? 'Saved' : 'Action needed'} message={notice.text} />}
          <NominationStatus form={form} />
          <Invitations key={`${nomination?.nomination_id}-${nomination?.attempt}`} form={form} />
          {registrationApproved && !registrationLoading && (editable ? <Editor form={form} /> : <SubmittedPanel form={form} />)}
        </div>
      </DashboardShell>
      {busy && (
        <div role="status" className="fixed inset-0 z-[100] flex items-center justify-center bg-brandNavy/50 p-4 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-3 rounded-xl bg-white px-8 py-6 shadow-rk-lg">
            <Spinner />
            <p className="text-sm font-bold text-ink">{form.status === 'approved' ? 'Preparing official form…' : 'Saving nomination…'}</p>
          </div>
        </div>
      )}
    </Layout>
  );
}
