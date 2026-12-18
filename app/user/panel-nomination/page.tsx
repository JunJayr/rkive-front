'use client';

import { Fragment, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  FiArrowLeft, FiArrowRight, FiCheck, FiChevronDown, FiClock, FiDownload,
  FiFileText, FiPlus, FiSend, FiTrash2, FiUser, FiUsers,
} from 'react-icons/fi';
import { useDepartmentOptions, usePanelGeneration } from '@/hooks';
import { Notice, StatusBadge } from '@/components/common/Feedback';
import Sidebar from '@/components/common/Sidebar';
import Spinner from '@/components/common/Spinner';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import { FacultySelector } from '@/components/common/workflow/FacultySelector';
import { facultyDepartmentValue } from '@/components/common/workflow/facultyGroups';
import Layout from '@/components/utils/Layout';
import { completedSteps, stages, submissionEvents } from './progress';

type FormState = ReturnType<typeof usePanelGeneration>;
const card = 'rk-card p-4 sm:p-6';
const heading = 'flex items-center gap-2.5 font-sans text-sm font-bold uppercase tracking-wide text-brandNavy before:h-4 before:w-1 before:rounded-full before:bg-brandGold';
const disclosure = 'flex cursor-pointer list-none items-center justify-between gap-3 rounded focus-visible:outline-brandNavy [&::-webkit-details-marker]:hidden';
const chevron = 'shrink-0 text-brandNavy transition-transform group-open:rotate-180';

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
    case 'replacement_required': return form.nomination?.permissions?.can_submit
      ? 'Replace each declined panelist and resubmit. Your adviser must endorse the new roster and everyone must accept again.'
      : 'The research group must replace declined panelists and resubmit.';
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
      <ol aria-label="Nomination progress" className="my-5 flex flex-col sm:flex-row">
        {stages.map((label, index) => {
          const done = index < completed;
          const current = index === completed;
          return (
            <li key={label} aria-current={current ? 'step' : undefined}
              className="relative flex flex-1 items-center gap-3 pb-3 last:pb-0 sm:flex-col sm:gap-2 sm:pb-0 sm:text-center">
              {index < stages.length - 1 && (
                <span aria-hidden className={`absolute left-[15px] top-4 h-full w-0.5 sm:left-1/2 sm:h-0.5 sm:w-full ${done ? 'bg-brandGold' : 'bg-brandBorder'}`} />
              )}
              <span aria-hidden className={`relative grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 ${
                done ? 'border-brandNavy bg-brandNavy text-white' : current
                  ? 'border-brandGold bg-white ring-4 ring-brandGold/15' : 'border-brandBorder bg-white'
              }`}>
                {done ? <FiCheck strokeWidth={3} /> : current && <span className="h-3 w-3 rounded-full bg-brandGold" />}
              </span>
              <span className={`text-xs font-semibold ${done || current ? 'text-brandNavy' : 'text-mutedSlate'}`}>
                {label}<span className="sr-only">{done ? ', completed' : current ? ', current' : ', upcoming'}</span>
              </span>
            </li>
          );
        })}
      </ol>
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
      {!!events.length && (
        <details className="group mt-3 border-t border-brandBorder pt-2">
          <summary className={`${disclosure} py-1.5 text-[13px] font-semibold text-brandNavy`}>
            <span className="flex items-center gap-2"><FiClock aria-hidden /> Submission History</span>
            <FiChevronDown aria-hidden className={chevron} />
          </summary>
          <ol className="ml-2 mt-3 border-l border-brandBorder pl-5 text-xs">
            {events.map(({ attempt, time, title, detail }, index) => (
              <li key={`${time}-${index}`} className="relative break-words pb-4 last:pb-0">
                <span aria-hidden className="absolute -left-[25px] top-1 h-2 w-2 rounded-full bg-brandGold" />
                <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
                  <strong className="text-brandNavy">Attempt {attempt} · <span className="capitalize">{title}</span></strong>
                  {time && <time dateTime={time} className="text-mutedSlate">{new Date(time).toLocaleString()}</time>}
                </div>
                {detail && <p className="mt-1 text-mutedSlate">{detail}</p>}
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}

function Table({ title, columns, children }: { title: string; columns: string[]; children: ReactNode }) {
  return (
    <table aria-label={title} className="rk-table table-fixed [overflow-wrap:anywhere] max-sm:block max-sm:[&_tbody]:block max-sm:[&_td]:block max-sm:[&_td]:border-0 max-sm:[&_td]:px-0 max-sm:[&_td]:py-0.5 max-sm:[&_tr]:block max-sm:[&_tr]:border-b max-sm:[&_tr]:border-brandBorder max-sm:[&_tr]:py-2">
      <thead className="max-sm:sr-only">
        <tr>{columns.map(label => <th key={label} scope="col">{label}</th>)}</tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

function Cell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <td>
      <div className="max-sm:grid max-sm:grid-cols-[6rem_minmax(0,1fr)] max-sm:items-center max-sm:gap-2">
        <span aria-hidden className="text-xs font-medium text-mutedSlate sm:hidden">{label}</span>
        <div>{children}</div>
      </div>
    </td>
  );
}

function Invitations({ form }: { form: FormState }) {
  const { nomination, registrationApproved, busy, facultyList, facultyLoading, fields, resubmitReplacements } = form;
  const [choices, setChoices] = useState<Record<number, string>>({});
  const invitations = nomination?.panel_invitations ?? [];
  if (!invitations.length) return null;
  const declined = invitations.filter(member => member.response === 'declined');
  const replacing = declined.length > 0 && form.status === 'replacement_required'
    && registrationApproved && nomination?.permissions?.can_submit;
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
          const change = (value: string) => setChoices(prev => ({ ...prev, [id]: value }));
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
              {member.response === 'declined' && (member.response_reason || replacing) && (
                <tr>
                  <td colSpan={4}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {member.response_reason && <p className="text-xs text-danger"><strong>Decline reason:</strong> {member.response_reason}</p>}
                      {replacing && (choices[id] === undefined ? (
                        <button type="button" className="rk-btn-secondary rk-btn-sm" disabled={busy}
                          aria-label={`Replace panelist ${member.name}`} onClick={() => change('')}>Replace Panelist</button>
                      ) : (
                        <div className="w-full">
                          <label htmlFor={`replacement-${id}`} className="rk-label">Replacement for {member.name}</label>
                          <FacultySelector id={`replacement-${id}`} faculty={facultyList} department={fields.department}
                            isLoading={facultyLoading} disabled={busy} value={choices[id]} onChange={change}
                            disabledIds={[...form.roster.map(row => row.faculty_id), ...declined
                              .filter(other => other.assignment_id !== id).map(other => choices[other.assignment_id])].filter(Boolean)} />
                        </div>
                      ))}
                    </div>
                  </td>
                </tr>
              )}
            </Fragment>
          );
        })}
      </Table>
      {replacing && (
        <div className="mt-4 flex justify-end">
          <button type="button" className="rk-btn-amber disabled:opacity-50"
            disabled={busy || declined.some(m => !choices[m.assignment_id])}
            onClick={() => void resubmitReplacements(Object.fromEntries(declined.map(
              m => [m.assignment_id, Number(choices[m.assignment_id])],
            )))}>
            <FiSend aria-hidden /> Resubmit Nomination
          </button>
        </div>
      )}
    </section>
  );
}

function Subheading({ children, icon }: { children: ReactNode; icon: ReactNode }) {
  return <h3 className="rk-panel-title mb-3 flex items-center gap-2 text-brandNavy">{icon}{children}</h3>;
}

function SubmittedPanel({ form }: { form: FormState }) {
  const { fields, nomination, facultyList, proponents, roleLabel, handleOfficialForm, busy } = form;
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
          <Table title="Research proponents" columns={['Name', 'Email']}>
            {people.map((person, index) => (
              <tr key={person.id}>
                <Cell label="Name">
                  <strong>{person.name}</strong>
                  {lead && index === Math.max(0, leadIndex) && <span className="rk-badge rk-badge--gold ml-2">Lead</span>}
                </Cell>
                <Cell label="Email">{person.email || '—'}</Cell>
              </tr>
            ))}
          </Table>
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
        {nomination.status === 'approved' && (
          <div className="flex justify-end">
            <button type="button" onClick={() => void handleOfficialForm()} disabled={busy} className="rk-btn-primary">
              <FiDownload aria-hidden /> Download Official Form
            </button>
          </div>
        )}
      </div>
    </details>
  );
}

function Editor({ form }: { form: FormState }) {
  const {
    fields, changeField, busy, proponents, changeProponent, removeProponent, addProponent,
    roster, roleLabel, facultyList, facultyLoading, changeFaculty, removePanelMember,
    addPanelMember, blockers, handleSubmit, needsRevision,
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
        <section>
          <Subheading icon={<FiUsers aria-hidden />}>Research Proponents</Subheading>
          <div className="space-y-3">
            {proponents.map((row, index) => (
              <div key={row.id} className="flex items-end gap-2">
                <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor={`name-${row.id}`} className="rk-label">Proponent {index + 1}</label>
                    <input id={`name-${row.id}`} value={row.name} onChange={e => changeProponent(row.id, 'name', e.target.value)}
                      disabled={busy} placeholder="Full name" className="rk-input" />
                  </div>
                  <div>
                    <label htmlFor={`email-${row.id}`} className="rk-label">Email (optional)<span className="sr-only"> for proponent {index + 1}</span></label>
                    <input id={`email-${row.id}`} value={row.email} onChange={e => changeProponent(row.id, 'email', e.target.value)}
                      disabled={busy} placeholder="name@example.com" className="rk-input" />
                  </div>
                </div>
                {proponents.length > 1 && (
                  <button type="button" onClick={() => removeProponent(row.id)} aria-label={`Remove proponent ${index + 1}`}
                    className="rounded-lg p-3 text-danger hover:bg-danger/10" disabled={busy}><FiTrash2 aria-hidden /></button>
                )}
              </div>
            ))}
          </div>
          <button type="button" onClick={addProponent} disabled={busy} className="rk-btn-secondary rk-btn-sm mt-3">
            <FiPlus aria-hidden /> Add Proponent
          </button>
        </section>
        <section>
          <Subheading icon={<FiUser aria-hidden />}>Nominated Adviser and Panel</Subheading>
          <p className="mb-3 text-xs text-mutedSlate">Select an adviser, a chair and at least two other panelists. Changing the adviser here does not affect registration.</p>
          <div className="space-y-3">
            {roster.map(row => (
              <div key={row.id} className="grid grid-cols-[1fr_auto] items-center gap-2 sm:grid-cols-[10rem_minmax(0,1fr)_2.5rem]">
                <label htmlFor={`faculty-${row.id}`} className="text-xs font-bold text-ink max-sm:col-span-2">{roleLabel(row.role)}</label>
                <div className="min-w-0">
                  <FacultySelector id={`faculty-${row.id}`} aria-label={roleLabel(row.role)}
                    faculty={facultyList} isLoading={facultyLoading} value={row.faculty_id}
                    onChange={id => changeFaculty(row.id, id)} department={fields.department} disabled={busy}
                    disabledIds={roster.filter(other => other.id !== row.id && other.faculty_id).map(other => other.faculty_id)}
                    placeholder={`Select ${roleLabel(row.role)}`} />
                </div>
                {!['adviser', 'panel_chair', 'panel1'].includes(row.role) && (
                  <button type="button" onClick={() => removePanelMember(row.id)} aria-label={`Remove ${roleLabel(row.role)}`}
                    className="rounded-lg p-3 text-danger hover:bg-danger/10" disabled={busy}><FiTrash2 aria-hidden /></button>
                )}
              </div>
            ))}
          </div>
          <button type="button" onClick={addPanelMember} disabled={busy} className="rk-btn-secondary rk-btn-sm mt-3">
            <FiPlus aria-hidden /> Add Panel Member
          </button>
        </section>
        {!!blockers.length && (
          <ul className="list-disc space-y-1 rounded-md bg-warning/10 py-3 pl-8 pr-3 text-xs text-[#7c4a08]">
            {blockers.map(item => <li key={item}>{item}</li>)}
          </ul>
        )}
        {canSubmit && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-brandBorder pt-4">
            <p className="text-xs text-mutedSlate">Your changes are saved on submission.</p>
            <button type="submit" disabled={busy || !!blockers.length} className="rk-btn-amber disabled:opacity-50 max-sm:w-full">
              <FiSend aria-hidden /> {needsRevision ? 'Resubmit' : 'Submit'} Nomination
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
      <DashboardShell sidebar={<Sidebar />} notificationsHref="/user/notifications" dashboardHref="/user" maxWidth="max-w-5xl">
        <DashboardHeader eyebrow="Academic workflow · Stage 1" title="Panel Nomination">
          <Link href="/user/defense-application" className="rk-link inline-flex items-center gap-1.5 !text-xs">
            <FiArrowLeft aria-hidden /> All applications
          </Link>
        </DashboardHeader>
        <div className="space-y-4">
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
