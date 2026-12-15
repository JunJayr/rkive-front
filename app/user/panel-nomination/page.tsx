'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import {
  FiArrowLeft,
  FiDownload,
  FiFileText,
  FiInfo,
  FiPlus,
  FiRefreshCw,
  FiSend,
  FiTrash2,
  FiUser,
  FiUsers,
} from 'react-icons/fi';

import { useDepartmentOptions, usePanelGeneration } from '@/hooks';

import Spinner from '@/components/common/Spinner';
import { NominationStageTracker } from '@/components/common/workflow/NominationReviews';
import { Notice, StatusBadge } from '@/components/common/Feedback';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import { FacultySelector } from '@/components/common/workflow/FacultySelector';
import AssignmentManager from '@/components/common/workflow/AssignmentManager';
import Sidebar from '@/components/common/Sidebar';
import Layout from '@/components/utils/Layout';

const inputClass = 'rk-input';

const labelClass = 'rk-label';

const FIXED_ROLE_KEYS = ['adviser', 'panel_chair', 'panel1'];

export default function PanelNominationPage() {
  const {
    fields,
    proponents,
    roster,
    nomination,
    nominationId,
    status,
    attempt,
    reason,
    decisionReason,
    blockers,
    editable,
    locked,
    needsRevision,
    busy,
    preview,
    notice,
    facultyList,
    facultyLoading,
    registrationLoading,
    registrationGate,
    registrationApproved,
    isDean,
    facultyId,
    refreshNominations,
    canManageDepartment,
    changeField,
    changeProponent,
    addProponent,
    removeProponent,
    changeFaculty,
    addPanelMember,
    removePanelMember,
    handleSubmit,
    handleRevision,
    handleOfficialForm,
    clearPreview,
    roleLabel,
  } = usePanelGeneration();
  const departmentOptions = useDepartmentOptions(fields.department);

  const managedAssignments = (nomination?.faculty_roster || []).map((entry) => {
    const invitation = nomination?.panel_invitations?.find(
      (member) => member.faculty_id === entry.faculty_id && member.position === entry.role,
    );
    const facultyRecord = facultyList.find((member) => member.facultyID === entry.faculty_id);
    return {
      assignmentId: invitation?.assignment_id,
      role: entry.role,
      label: entry.label || roleLabel(entry.role),
      facultyId: entry.faculty_id,
      name: entry.name || invitation?.name || '',
      department: facultyRecord?.department || facultyRecord?.user_department || undefined,
      response: invitation?.response,
    };
  });
  const isAssignedAdviser = Boolean(
    facultyId && nomination?.faculty_roster?.some(
      (entry) => entry.role === 'adviser' && entry.faculty_id === facultyId,
    ),
  );
  const canDirectReplace = isDean || canManageDepartment || isAssignedAdviser;
  const canReplaceAdviser = isDean || canManageDepartment;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    if (busy) document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [busy]);

  const previewHref = preview?.url
    ? `${preview.url}${preview.isPdf ? '#toolbar=0' : ''}`
    : null;
  const previewName = `panel_nomination_${nominationId ?? 'draft'}.${preview?.isPdf ? 'pdf' : 'docx'}`;

  return (
    <Layout>
      <DashboardShell sidebar={<Sidebar />} notificationsHref="/user#notifications" dashboardHref="/user" maxWidth="max-w-5xl">
        <div className="mb-4 flex items-center justify-end">
          <Link href="/user/defense-application" className="rk-link inline-flex items-center gap-1.5 !text-xs">
            <FiArrowLeft size={13} aria-hidden /> All applications
          </Link>
        </div>
        <DashboardHeader
          eyebrow="Academic workflow · Stage 1"
          title="Panel Nomination"
          subtitle="This is the first stage of the defense workflow. Nominate your research adviser and panel, save the record, and submit it for approval before any defense application can be opened."
        />

        {registrationLoading ? (
          <div className="mb-6">
            <Notice tone="info" title="Checking academic registration" message="Verifying your Academic Registration approval status…" />
          </div>
        ) : registrationApproved ? (
          <div className="mb-6">
            <Notice tone="success" title="Academic registration approved" message={registrationGate.message} />
          </div>
        ) : (
          <section className="rk-card mb-6 space-y-3 p-5 sm:p-6" aria-label="Academic registration approval required">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-sans text-base font-bold text-ink">Academic registration approval required</h2>
              <StatusBadge status={registrationGate.state === 'pending' ? 'submitted' : registrationGate.state === 'rejected' ? 'rejected' : 'draft'} label={registrationGate.label} />
            </div>
            <Notice
              tone={registrationGate.tone}
              title={registrationGate.state === 'pending' ? 'Pending adviser approval' : registrationGate.state === 'rejected' ? 'Registration rejected' : 'Not registered'}
              message={(
                <>
                  <p>{registrationGate.message}</p>
                  {registrationGate.reason ? <p className="mt-1 font-semibold">Adviser reason: {registrationGate.reason}</p> : null}
                </>
              )}
            />
            <p className="text-xs leading-5 text-mutedSlate">
              Panel Nomination stays unavailable until your assigned Adviser approves your Academic Registration.
              The backend enforces the same rule, so this cannot be bypassed from the address bar or an API request.
            </p>
            <Link href="/user/academic-registration" className="rk-btn-primary inline-flex">
              {registrationGate.state === 'pending' ? 'View registration status' : 'Complete academic registration'}
            </Link>
          </section>
        )}

        {notice && (
          <div className="mb-6">
            <Notice
              tone={notice.type === 'ok' ? 'success' : 'error'}
              title={notice.type === 'ok' ? 'Saved' : 'Action needed'}
              message={notice.text}
            />
          </div>
        )}

              <section className="rk-card mb-6 p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-sans text-base font-bold text-ink">Nomination status</h2>
                    <p className="mt-1 text-xs text-mutedSlate">
                      {nominationId
                        ? `Record #${nominationId} · Attempt ${attempt}`
                        : 'No nomination record saved yet'}
                      {nomination?.submitted_at ? ` · Submitted ${new Date(nomination.submitted_at).toLocaleDateString()}` : ''}
                    </p>
                  </div>
                  <StatusBadge status={status} />
                </div>
                {!!reason && (
                  <p className="mt-4 rounded-xl bg-warning/10 px-4 py-3 text-xs font-semibold text-[#7c4a08]">{reason}</p>
                )}
                {!!decisionReason && (
                  <p className="mt-3 rounded-xl bg-danger/10 px-4 py-3 text-xs font-semibold text-[#9c2b2b]">
                    Review comment: {decisionReason}
                  </p>
                )}
                {nomination && (
                  <div className="mt-4 space-y-2">
                    <NominationStageTracker nomination={nomination} />
                    <div className="grid gap-2 text-xs text-mutedSlate sm:grid-cols-2">
                      <p className="rounded-lg bg-brandSurface px-3 py-2">
                        Adviser approval:{' '}
                        <strong className="text-ink">
                          {nomination.adviser_approved_at
                            ? `${new Date(nomination.adviser_approved_at).toLocaleString()}${nomination.adviser_approved_by ? ` by ${nomination.adviser_approved_by}` : ''}`
                            : 'Pending'}
                        </strong>
                      </p>
                      <p className="rounded-lg bg-brandSurface px-3 py-2">
                        Department Head final approval:{' '}
                        <strong className="text-ink">
                          {nomination.department_head_approved_at
                            ? `${new Date(nomination.department_head_approved_at).toLocaleString()}${nomination.department_head_approved_by ? ` by ${nomination.department_head_approved_by}` : ''}`
                            : 'Pending panel responses / Department Head action'}
                        </strong>
                      </p>
                    </div>
                    {!!nomination.reviews?.length && (
                      <div className="rounded-lg bg-brandSurface px-3 py-2">
                        <p className="font-bold text-ink">Review history</p>
                        <ul className="mt-1 space-y-1">
                          {nomination.reviews.map((review) => (
                            <li key={review.review_id}>
                              {review.reviewer || 'Reviewer'} — {(review.status || 'pending').replace('_', ' ')}
                              {review.reviewed_at ? ` · ${new Date(review.reviewed_at).toLocaleString()}` : ''}
                              {review.comments ? ` — “${review.comments}”` : ''}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
                {locked && (
                  <p className="mt-3 flex items-start gap-2 text-xs text-mutedSlate">
                    <FiInfo className="mt-0.5 shrink-0 text-brandNavy" />
                    This nomination is read-only.{' '}
                    {status === 'approved'
                      ? 'The official form is available for download below.'
                      : 'The official form unlocks once the nomination is approved.'}
                  </p>
                )}
                {needsRevision && (
                  <button type="button" onClick={() => void handleRevision()} disabled={busy} className="rk-btn-amber rk-btn-sm mt-4 disabled:opacity-50">
                    <FiRefreshCw size={14} aria-hidden /> Start revision
                  </button>
                )}
              </section>

              {!!nomination?.panel_invitations?.length && (
                <section className="rk-card mb-6 p-5 sm:p-6">
                  <h2 className="font-sans text-base font-bold text-ink">Panel invitation status</h2>
                  <p className="mt-1 text-xs text-mutedSlate">
                    See which nominated panelists have accepted and who still needs to respond.
                  </p>
                  <ul className="mt-4 space-y-2">
                    {nomination.panel_invitations.map((member) => (
                      <li key={member.assignment_id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brandBorder bg-brandSurface/70 px-4 py-3 text-sm">
                        <div>
                          <p className="font-semibold text-ink">{member.name || 'Unknown panelist'}</p>
                          <p className="text-xs text-mutedSlate">{member.position_label}</p>
                          {member.response_reason ? (
                            <p className="mt-0.5 text-xs font-semibold text-[#9c2b2b]">Decline reason: {member.response_reason}</p>
                          ) : null}
                          {member.responded_at ? (
                            <p className="mt-0.5 text-[11px] text-mutedSlate/70">Responded {new Date(member.responded_at).toLocaleString()}</p>
                          ) : null}
                        </div>
                        <StatusBadge
                          status={member.response}
                          label={member.response === 'accepted' ? 'Accepted' : member.response === 'declined' ? 'Declined' : 'Pending'}
                        />
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {nomination && managedAssignments.length ? (
                <div className="mb-6">
                  <AssignmentManager
                    mode="nomination"
                    nominationId={nomination.nomination_id}
                    department={nomination.department}
                    assignments={managedAssignments}
                    canDirectReplace={canDirectReplace}
                    canReplaceAdviser={canReplaceAdviser}
                    canRequest={!canDirectReplace}
                    onChanged={() => void refreshNominations()}
                  />
                </div>
              ) : null}

              {registrationApproved && !registrationLoading ? (
              <div className="rk-card overflow-hidden">
                <div className="flex items-center gap-4 border-b border-brandBorder bg-brandSurface/50 px-5 py-5 sm:px-6">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brandNavy-50 text-brandNavy">
                    <FiUsers size={22} aria-hidden />
                  </div>
                  <div>
                    <h2 className="font-sans text-lg font-bold text-ink">
                      {preview ? 'Panel Nomination Preview' : 'Oral Examination Panel'}
                    </h2>
                    <p className="mt-0.5 text-xs text-mutedSlate">
                      {preview
                        ? 'Review the generated document or download it.'
                        : editable
                          ? 'Complete the nomination form below.'
                          : 'Submitted values are shown for reference.'}
                    </p>
                  </div>
                </div>

                {preview && previewHref ? (
                  <div className="p-5 sm:p-8">
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="font-bold text-ink">Generated Nomination Document</h3>
                        <p className="mt-1 text-xs text-mutedSlate">Saved before this preview was shown.</p>
                      </div>
                      <StatusBadge status="approved" label="Document ready" withDot={false} />
                    </div>
                    {preview.isPdf ? (
                      <iframe src={previewHref} title="Panel Nomination document preview" className="h-[650px] w-full rounded-xl border border-brandBorder bg-brandSurface" />
                    ) : (
                      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-brandBorder bg-brandSurface px-6 py-16 text-center">
                        <FiFileText size={36} className="text-mutedSlate/70" aria-hidden />
                        <p className="mt-3 text-sm font-semibold text-ink">Word document generated</p>
                        <p className="mt-1 text-xs text-mutedSlate">Your browser cannot preview DOCX files. Download it to review.</p>
                      </div>
                    )}
                    <div className="mt-6 flex flex-wrap justify-end gap-3">
                      <button type="button" onClick={clearPreview} className="rk-btn-secondary">
                        <FiArrowLeft size={16} aria-hidden /> Back to edit
                      </button>
                      <a href={previewHref} download={previewName} className="rk-btn-primary">
                        <FiDownload size={17} aria-hidden /> Download nomination
                      </a>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={(event) => { event.preventDefault(); void handleSubmit(); }} className="space-y-10 p-5 sm:p-8">
                    <section className="space-y-5">
                      <div className="flex items-center gap-3 border-b border-brandBorder pb-4">
                        <FiFileText size={20} className="text-brandNavy" />
                        <h3 className="font-sans text-lg font-bold text-ink">Thesis Information</h3>
                      </div>
                      <div>
                        <label htmlFor="department" className={labelClass}>Department</label>
                        <select id="department" name="department" value={fields.department} onChange={changeField} disabled={!editable || busy} className={inputClass}>
                          <option value="">Select Department</option>
                          {departmentOptions.map((department) => (
                            <option key={department.value} value={department.value}>{department.label}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="research_title" className={labelClass}>
                          Proposed Thesis Title <span className="ml-1 text-danger">*</span>
                        </label>
                        <input id="research_title" name="research_title" value={fields.research_title} onChange={changeField} required disabled={!editable || busy} placeholder="Enter your proposed thesis title" className={inputClass} />
                      </div>
                      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                        <div>
                          <label htmlFor="lead_researcher" className={labelClass}>
                            Lead Researcher <span className="ml-1 text-danger">*</span>
                          </label>
                          <input id="lead_researcher" name="lead_researcher" value={fields.lead_researcher} onChange={changeField} required disabled={!editable || busy} placeholder="Full name" className={inputClass} />
                        </div>
                        <div>
                          <label htmlFor="lead_contactno" className={labelClass}>Contact Number</label>
                          <input id="lead_contactno" name="lead_contactno" type="tel" value={fields.lead_contactno} onChange={changeField} disabled={!editable || busy} placeholder="09XXXXXXXXX" className={inputClass} />
                        </div>
                      </div>
                    </section>

                    <section className="space-y-5">
                      <div className="flex items-center gap-3 border-b border-brandBorder pb-4">
                        <FiUsers size={20} className="text-brandNavy" />
                        <h3 className="font-sans text-lg font-bold text-ink">Research Proponents</h3>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm leading-6 text-mutedSlate">
                          Three proponents are required. Add more when your group has additional members.
                        </p>
                        <button type="button" onClick={addProponent} disabled={!editable || busy} className="rk-btn-secondary rk-btn-sm disabled:opacity-50">
                          <FiPlus size={14} /> Add Proponent
                        </button>
                      </div>
                      <div className="grid grid-cols-1 gap-3">
                        {proponents.map((row, index) => (
                          <div key={row.id} className="flex items-start gap-4 rounded-xl border border-brandBorder bg-brandSurface/70 p-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brandNavy-50 text-sm font-bold text-brandNavy">
                              {index + 1}
                            </div>
                            <div className="grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
                              <div>
                                <label htmlFor={`proponent-name-${row.id}`} className="rk-label">Proponent {index + 1}</label>
                                <input id={`proponent-name-${row.id}`} value={row.name} onChange={(event) => changeProponent(row.id, 'name', event.target.value)} disabled={!editable || busy} placeholder={`Proponent ${index + 1} full name`} className={inputClass} />
                              </div>
                              <div>
                                <label htmlFor={`proponent-email-${row.id}`} className="rk-label">Email (optional)</label>
                                <input id={`proponent-email-${row.id}`} value={row.email} onChange={(event) => changeProponent(row.id, 'email', event.target.value)} disabled={!editable || busy} placeholder="name@example.com" className={inputClass} />
                              </div>
                            </div>
                            {proponents.length > 3 && editable && (
                              <button type="button" onClick={() => removeProponent(row.id)} aria-label={`Remove proponent ${index + 1}`} className="rounded-lg p-2 text-danger hover:bg-danger/10" disabled={busy}>
                                <FiTrash2 size={16} />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </section>

                    <section className="space-y-5">
                      <div className="flex items-center gap-3 border-b border-brandBorder pb-4">
                        <FiUser size={20} className="text-brandNavy" />
                        <h3 className="font-sans text-lg font-bold text-ink">Nominated Panel / Adviser Members</h3>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm leading-6 text-mutedSlate">
                          Adviser, Panel Chair, and Panel Member 1 are required. At least three distinct
                          non-adviser panel members must be nominated.
                        </p>
                        <button type="button" onClick={addPanelMember} disabled={!editable || busy} className="rk-btn-secondary rk-btn-sm disabled:opacity-50">
                          <FiPlus size={14} /> Add Panel Member
                        </button>
                      </div>
                      <div className="grid grid-cols-1 gap-4">
                        {roster.map((row, index) => {
                          const fixed = FIXED_ROLE_KEYS.includes(row.role);
                          return (
                            <div key={row.id} className="grid grid-cols-1 items-center gap-3 rounded-xl border border-brandBorder bg-brandSurface/70 p-4 sm:grid-cols-[190px_1fr_auto]">
                              <div className="flex items-center gap-3">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brandNavy-50 text-xs font-bold text-brandNavy">
                                  {index + 1}
                                </div>
                                <span className="text-xs font-bold text-ink">{roleLabel(row.role)}</span>
                              </div>
                              <FacultySelector
                                id={`faculty-${row.id}`}
                                aria-label={roleLabel(row.role)}
                                faculty={facultyList}
                                isLoading={facultyLoading}
                                value={row.faculty_id}
                                onChange={(facultyId) => changeFaculty(row.id, facultyId)}
                                department={fields.department}
                                disabled={!editable || busy}
                                disabledIds={roster.filter((other) => other.id !== row.id && other.faculty_id).map((other) => other.faculty_id)}
                                placeholder="Select Panel / Adviser Member"
                              />
                              {!fixed && editable && (
                                <button type="button" onClick={() => removePanelMember(row.id)} aria-label={`Remove ${roleLabel(row.role)}`} className="justify-self-end rounded-lg p-2 text-danger hover:bg-danger/10" disabled={busy}>
                                  <FiTrash2 size={16} />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </section>

                    {!!blockers.length && editable && (
                      <div className="rounded-xl border border-warning/40 bg-warning/10 p-5">
                        <p className="text-sm font-bold text-[#7c4a08]">Complete these items before submitting:</p>
                        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#7c4a08]">
                          {blockers.map((item) => <li key={item}>{item}</li>)}
                        </ul>
                      </div>
                    )}

                    <div className="flex items-start gap-3 rounded-xl border border-brandNavy-100 bg-brandNavy-50/60 p-5">
                      <FiInfo size={19} className="mt-0.5 shrink-0 text-brandNavy" aria-hidden />
                      <div>
                        <p className="text-sm font-bold text-brandNavy">Before submitting</p>
                        <p className="mt-1 text-xs leading-6 text-mutedSlate">
                          Exact sequence: you submit → your Adviser reviews and approves → panel
                          invitations are sent → panelists accept or decline → the Department Head gives
                          final approval. Accepting an invitation is not final approval. After approval,
                          this roster is copied into every defense form and cannot be replaced there.
                          If a panelist declines, the Department Head must select a replacement before
                          final approval. The official nomination form becomes downloadable only after
                          the nomination is approved.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-center justify-between gap-4 border-t border-brandBorder pt-7 sm:flex-row">
                      <p className="text-xs text-mutedSlate/70">
                        {nominationId ? `Saved nomination #${nominationId}` : 'Not saved yet'}
                      </p>
                      <div className="flex w-full flex-wrap items-center justify-end gap-3 sm:w-auto">
                        {nominationId && status === 'approved' && (
                          <button type="button" onClick={() => void handleOfficialForm()} disabled={busy} className="rk-btn-secondary disabled:opacity-50">
                            <FiDownload size={16} aria-hidden /> Official form
                          </button>
                        )}
                        {nominationId && ['submitted', 'pending'].includes(status) && (
                          <p className="w-full text-right text-xs font-semibold text-[#7c4a08] sm:w-auto">
                            The official form unlocks once the nomination is approved.
                          </p>
                        )}
                        {editable ? (
                          <button type="submit" disabled={busy || blockers.length > 0} className="rk-btn-amber w-full px-8 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">
                            {busy ? <Spinner sm /> : <><FiSend size={16} aria-hidden /> Submit nomination</>}
                          </button>
                        ) : status !== 'approved' && (
                          <p className={`w-full text-right text-xs font-semibold sm:w-auto ${needsRevision ? 'text-[#7c4a08]' : 'text-mutedSlate'}`}>
                            {needsRevision
                              ? 'Start a revision above to update and resubmit this nomination.'
                              : status === 'submitted' || status === 'pending'
                                ? 'Nomination submitted. Waiting for Adviser review.'
                                : status === 'adviser_approved' || status === 'panel_invited'
                                  ? 'Adviser approved and invitations sent. Waiting for panel responses and Department Head final approval.'
                                  : 'Nomination submitted. Waiting for every nominated panelist to accept.'}
                          </p>
                        )}
                      </div>
                    </div>
                  </form>
                )}
              </div>
              ) : null}
      </DashboardShell>

        {busy && (
          <div role="status" aria-live="polite" aria-label="Saving panel nomination" className="fixed inset-0 z-[100] flex items-center justify-center bg-brandNavy/50 p-4 backdrop-blur-sm">
            <div className="flex flex-col items-center gap-3 rounded-xl bg-white px-8 py-6 shadow-rk-lg">
              <Spinner />
              <p className="text-sm font-bold text-ink">Saving nomination…</p>
              <p className="text-center text-xs text-mutedSlate">Please wait while your record is written.</p>
            </div>
          </div>
        )}
    </Layout>
  );
}
