'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { FiClipboard, FiEye, FiPlus, FiSend, FiTrash2, FiUserCheck, FiUsers } from 'react-icons/fi';

import { ActionSpinner, EmptyState, Notice, StatusBadge } from '@/components/common/Feedback';
import Spinner from '@/components/common/Spinner';
import { useDepartmentOptions } from '@/hooks';
import {
  useGetAssignedStudentRegistrationsQuery,
  useGetDepartmentPanelRegistrationsQuery,
  useGetFacultyQuery,
  useGetPanelRegistrationQuery,
  useGetPendingPanelQueueQuery,
  useGetPendingStudentQueueQuery,
  useGetProfileQuery,
  useGetStudentRegistrationQuery,
  useLazyGetPanelRegistrationSignatureQuery,
  useLazyGetPendingPanelSignatureQuery,
  useReviewPanelRegistrationMutation,
  useReviewPendingPanelRegistrationMutation,
  useReviewPendingStudentRegistrationMutation,
  useReviewStudentRegistrationMutation,
  useSubmitPanelRegistrationMutation,
  useSubmitStudentRegistrationMutation,
  type PendingRegistrationRecord,
  type RegistrationDecision,
  type StudentRegistration,
} from '@/redux/features/authApiSlice';
import { FacultySelector } from './FacultySelector';
import { formatDateTime, workflowErrorText, workflowInputClass } from './errors';

type NoticeState = { tone: 'success' | 'error'; text: string } | null;

const labelClass = 'rk-label';

/** Authenticated view of a panel registration e-signature image. */
export function PanelSignatureImage({ registrationId }: { registrationId: number }) {
  const [fetchSignature, { isFetching, error }] = useLazyGetPanelRegistrationSignatureQuery();
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const toggle = async () => {
    if (url) { setUrl(null); return; }
    try {
      const blob = await fetchSignature(registrationId).unwrap();
      setUrl(URL.createObjectURL(blob));
    } catch {
      // Inline error rendered below.
    }
  };

  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        onClick={() => void toggle()}
        disabled={isFetching}
        className="rk-link inline-flex items-center gap-1 !text-xs disabled:opacity-50"
      >
        <FiEye size={13} aria-hidden /> {isFetching ? 'Loading signature…' : url ? 'Hide e-signature' : 'View e-signature'}
      </button>
      {error ? <span className="text-xs text-[#9c2b2b]">{workflowErrorText(error)}</span> : null}
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="Registered panel e-signature" className="max-h-24 rounded-lg border border-brandBorder bg-white object-contain p-1" />
      ) : null}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Student academic registration (after login/account activation)              */
/* -------------------------------------------------------------------------- */

interface ProponentRow { id: number; name: string; email: string; student_number: string }

export function StudentRegistrationCard() {
  const { data: registration, isLoading, refetch } = useGetStudentRegistrationQuery();
  const { data: faculty = [] } = useGetFacultyQuery();
  const [submitRegistration, { isLoading: submitting }] = useSubmitStudentRegistrationMutation();
  const [department, setDepartment] = useState('');
  const [adviserId, setAdviserId] = useState('');
  const [proponents, setProponents] = useState<ProponentRow[]>(() => [
    { id: 1, name: '', email: '', student_number: '' },
    { id: 2, name: '', email: '', student_number: '' },
    { id: 3, name: '', email: '', student_number: '' },
  ]);
  const nextId = useRef(4);
  const loadedMarker = useRef('');
  const [notice, setNotice] = useState<NoticeState>(null);
  const departmentOptions = useDepartmentOptions(department, registration ? [registration.department] : []);

  // Only accounts linked to a login can be the assigned adviser (backend rule).
  const adviserOptions = faculty.filter((member) => member.user !== null && member.user !== undefined && member.user !== '');

  useEffect(() => {
    if (!registration) return;
    const marker = `${registration.status}:${registration.submitted_at ?? ''}:${registration.approved_at ?? ''}`;
    if (loadedMarker.current === marker) return;
    loadedMarker.current = marker;
    setDepartment(registration.department || '');
    setAdviserId(registration.adviser_id ? String(registration.adviser_id) : '');
    const saved = registration.proponents ?? [];
    setProponents([
      ...saved.map((p, index) => ({
        id: index + 1,
        name: p.name || '',
        email: p.email || '',
        student_number: p.student_number || '',
      })),
      ...Array.from({ length: Math.max(0, 3 - saved.length) }, () => ({
        id: nextId.current++, name: '', email: '', student_number: '',
      })),
    ]);
    nextId.current = Math.max(nextId.current, saved.length + 1);
  }, [registration]);

  const status = registration?.status ?? 'draft';
  // Editable before submission, when returned for correction, and — as a
  // correction that re-enters Adviser review — after approval. A pending
  // ('submitted') registration stays locked while awaiting review.
  const formVisible = status !== 'submitted';

  const submit = async () => {
    setNotice(null);
    const cleaned = proponents
      .filter((row) => row.name.trim())
      .map((row) => ({ name: row.name.trim(), email: row.email.trim(), student_number: row.student_number.trim() }));
    if (!department.trim()) { setNotice({ tone: 'error', text: 'Department is required.' }); return; }
    if (!adviserId) { setNotice({ tone: 'error', text: 'Select your assigned Adviser. Only that adviser can approve this registration.' }); return; }
    if (cleaned.length < 1) { setNotice({ tone: 'error', text: 'Add at least one proponent (yourself as lead is added automatically if omitted).' }); return; }
    try {
      await submitRegistration({ department: department.trim(), adviser_id: Number(adviserId), proponents: cleaned }).unwrap();
      setNotice({ tone: 'success', text: 'Academic registration submitted. Your assigned Adviser will approve, reject, or request revision.' });
      loadedMarker.current = '';
      await refetch();
    } catch (error) {
      setNotice({ tone: 'error', text: workflowErrorText(error) });
    }
  };

  if (isLoading) {
    return (
      <section className="rk-card p-5 sm:p-6" aria-label="Student academic registration">
        <ActionSpinner label="Loading academic registration" />
      </section>
    );
  }

  return (
    <section className="rk-card space-y-4 p-5 sm:p-6" aria-label="Student academic registration">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 font-sans text-base font-bold text-ink">
            <FiClipboard /> Academic registration
          </h3>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-mutedSlate">
            Account activation (email verification) only lets you sign in. Academic registration is a
            separate step: your assigned Adviser must approve it before you can submit a Panel
            Nomination or defense application.
          </p>
        </div>
        <StatusBadge status={status} />
      </div>

      {registration ? (
        <dl className="grid gap-2 rounded-xl border-brandBorder bg-brandSurface/60 p-4 text-xs sm:grid-cols-2">
          <div><dt className="font-bold text-mutedSlate">Department</dt><dd className="mt-0.5 text-ink">{registration.department || '—'}</dd></div>
          <div><dt className="font-bold text-mutedSlate">Assigned Adviser</dt><dd className="mt-0.5 text-ink">{registration.adviser_name || 'Not selected yet'}</dd></div>
          <div><dt className="font-bold text-mutedSlate">Submitted</dt><dd className="mt-0.5 text-ink">{formatDateTime(registration.submitted_at)}</dd></div>
          <div><dt className="font-bold text-mutedSlate">Adviser decision</dt><dd className="mt-0.5 text-ink">{registration.approved_at ? formatDateTime(registration.approved_at) : status === 'submitted' ? 'Awaiting Adviser review' : '—'}</dd></div>
          {!!registration.reason && (
            <div className="sm:col-span-2"><dt className="font-bold text-danger">Adviser reason</dt><dd className="mt-0.5 text-[#9c2b2b]">{registration.reason}</dd></div>
          )}
          {!!registration.proponents?.length && (
            <div className="sm:col-span-2">
              <dt className="font-bold text-mutedSlate">Proponents</dt>
              <dd className="mt-1 flex flex-wrap gap-1.5">
                {registration.proponents.map((p) => (
                  <span key={p.proponent_id} className="rounded-md bg-white px-2.5 py-1 font-semibold text-ink ring-1 ring-brandBorder">
                    {p.name}{p.is_lead ? ' (lead)' : ''}{p.student_number ? ` · ${p.student_number}` : ''}
                  </span>
                ))}
              </dd>
            </div>
          )}
        </dl>
      ) : null}

      {status === 'submitted' && (
        <Notice tone="warning" title="Awaiting Adviser approval" message="Your assigned Adviser reviews this registration. You will be notified of the decision here and in your notifications." />
      )}
      {status === 'approved' && (
        <Notice tone="success" title="Academic registration approved" message="You may now proceed to the Panel Nomination and defense workflow. If details below need correction, resubmitting sends the registration back to your Adviser for re-review and locks Panel Nomination until it is approved again." />
      )}
      {(status === 'rejected' || status === 'revision_required') && (
        <Notice
          tone="error"
          title="Registration returned — corrections needed"
          message={`Your assigned Adviser returned this registration${registration?.reason ? `: ${registration.reason}` : ''}. Please correct the details below and resubmit for Adviser approval. Panel Nomination and defense applications remain locked until approval.`}
        />
      )}

      {formVisible && (
        <div className="space-y-4 border-t border-brandBorder pt-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="student-reg-department" className={labelClass}>Department *</label>
              <select id="student-reg-department" value={department} onChange={(e) => setDepartment(e.target.value)} disabled={submitting} className={workflowInputClass}>
                <option value="">Select department</option>
                {departmentOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="student-reg-adviser" className={labelClass}>Assigned Adviser *</label>
              <FacultySelector
                id="student-reg-adviser"
                faculty={adviserOptions}
                value={adviserId}
                onChange={setAdviserId}
                department={department}
                disabled={submitting}
                placeholder="Select your adviser"
              />
              <p className="rk-hint">Only linked Panel / Adviser accounts can approve registrations. Advisers from all departments are listed, grouped by department — your department’s advisers appear first, but any eligible adviser may be assigned.</p>
            </div>
          </div>

          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-sans text-sm font-bold text-ink">Proponents and their information</h4>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setProponents((rows) => [...rows, { id: nextId.current++, name: '', email: '', student_number: '' }])}
                className="rk-btn-secondary rk-btn-sm disabled:opacity-50"
              >
                <FiPlus size={13} aria-hidden /> Add proponent
              </button>
            </div>
            <div className="grid gap-3">
              {proponents.map((row, index) => (
                <div key={row.id} className="grid gap-2 rounded-xl border border-brandBorder bg-brandSurface/60 p-3 sm:grid-cols-[36px_1fr_1fr_1fr_auto] sm:items-end">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brandNavy-50 text-xs font-bold text-brandNavy">{index + 1}</span>
                  <div>
                    <label htmlFor={`prop-name-${row.id}`} className={labelClass}>Full name</label>
                    <input id={`prop-name-${row.id}`} value={row.name} onChange={(e) => setProponents((rows) => rows.map((r) => r.id === row.id ? { ...r, name: e.target.value } : r))} disabled={submitting} placeholder="Full name" className={workflowInputClass} />
                  </div>
                  <div>
                    <label htmlFor={`prop-email-${row.id}`} className={labelClass}>Email</label>
                    <input id={`prop-email-${row.id}`} type="email" value={row.email} onChange={(e) => setProponents((rows) => rows.map((r) => r.id === row.id ? { ...r, email: e.target.value } : r))} disabled={submitting} placeholder="name@example.com" className={workflowInputClass} />
                  </div>
                  <div>
                    <label htmlFor={`prop-number-${row.id}`} className={labelClass}>Student number</label>
                    <input id={`prop-number-${row.id}`} value={row.student_number} onChange={(e) => setProponents((rows) => rows.map((r) => r.id === row.id ? { ...r, student_number: e.target.value } : r))} disabled={submitting} placeholder="Student number" className={workflowInputClass} />
                  </div>
                  {proponents.length > 1 ? (
                    <button type="button" aria-label={`Remove proponent ${index + 1}`} disabled={submitting} onClick={() => setProponents((rows) => rows.filter((r) => r.id !== row.id))} className="rounded-lg p-2 text-danger transition hover:bg-danger/10 disabled:opacity-50">
                      <FiTrash2 size={15} />
                    </button>
                  ) : <span />}
                </div>
              ))}
            </div>
          </div>

          <button type="button" onClick={() => void submit()} disabled={submitting} className="rk-btn-primary inline-flex items-center gap-2 disabled:opacity-50">
            {submitting ? <Spinner sm /> : <><FiSend size={15} /> {status === 'approved' ? 'Resubmit for adviser re-review' : 'Submit academic registration'}</>}
          </button>
        </div>
      )}

      {notice ? <Notice tone={notice.tone} title="Academic registration" message={notice.text} /> : null}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Adviser queue: student registration review                                  */
/* -------------------------------------------------------------------------- */

function DecisionButtons({
  busy,
  onDecide,
}: {
  busy: boolean;
  onDecide: (decision: RegistrationDecision) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy} onClick={() => onDecide('approved')} className="rk-btn-success rk-btn-sm disabled:opacity-50">Approve</button>
      <button type="button" disabled={busy} onClick={() => onDecide('revision_required')} className="rk-btn-amber rk-btn-sm disabled:opacity-50">Request revision</button>
      <button type="button" disabled={busy} onClick={() => onDecide('rejected')} className="rk-btn-danger-outline rk-btn-sm disabled:opacity-50">Reject</button>
    </div>
  );
}

export function StudentRegistrationReviewQueue() {
  const { data: registrations = [], isLoading, refetch } = useGetAssignedStudentRegistrationsQuery();
  const [review, { isLoading: reviewing }] = useReviewStudentRegistrationMutation();
  const [reasons, setReasons] = useState<Record<number, string>>({});
  const [notice, setNotice] = useState<NoticeState>(null);

  const decide = async (registration: StudentRegistration, decision: RegistrationDecision) => {
    setNotice(null);
    const userId = registration.user_id;
    if (!userId) return;
    const reason = (reasons[userId] ?? '').trim();
    if (decision !== 'approved' && !reason) {
      setNotice({ tone: 'error', text: 'A reason is required when rejecting or requesting revision.' });
      return;
    }
    try {
      await review({ user_id: userId, decision, reason }).unwrap();
      setNotice({ tone: 'success', text: `Registration ${decision.replace('_', ' ')}.` });
      await refetch();
    } catch (error) {
      setNotice({ tone: 'error', text: workflowErrorText(error) });
    }
  };

  return (
    <section className="rk-card space-y-4 p-5 sm:p-6" aria-label="Student registration reviews">
      <div>
        <h3 className="flex items-center gap-2 font-sans text-base font-bold text-ink"><FiUserCheck /> Student registrations assigned to you</h3>
        <p className="mt-1 text-xs leading-5 text-mutedSlate">
          Only the Adviser assigned by the student may approve, reject, or request revision. This queue
          shows registrations where you are the assigned Adviser.
        </p>
      </div>
      {isLoading ? <ActionSpinner label="Loading registrations" /> : registrations.length === 0 ? (
        <EmptyState title="No pending registrations" description="Students who select you as their Adviser will appear here for review." />
      ) : (
        <ul className="space-y-3">
          {registrations.map((registration) => {
            const userId = registration.user_id ?? 0;
            return (
              <li key={userId} className="rounded-xl border border-brandBorder bg-brandSurface/60 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-ink">{`${registration.first_name ?? ''} ${registration.last_name ?? ''}`.trim() || registration.email || 'Student'}</p>
                    <p className="mt-0.5 text-xs text-mutedSlate">
                      {registration.email} · {registration.department} · Submitted {formatDateTime(registration.submitted_at)}
                    </p>
                  </div>
                  <StatusBadge status={registration.status} />
                </div>
                {!!registration.proponents?.length && (
                  <p className="mt-2 text-xs text-mutedSlate">
                    Proponents: {registration.proponents.map((p) => `${p.name}${p.email ? ` (${p.email})` : ''}${p.student_number ? ` · ${p.student_number}` : ''}`).join('; ')}
                  </p>
                )}
                <label htmlFor={`student-reg-reason-${userId}`} className={`${labelClass} mt-3`}>Reason (required to reject / request revision)</label>
                <textarea
                  id={`student-reg-reason-${userId}`}
                  value={reasons[userId] ?? ''}
                  onChange={(e) => setReasons((prev) => ({ ...prev, [userId]: e.target.value }))}
                  rows={2}
                  placeholder="Explain the decision when returning this registration…"
                  className={workflowInputClass}
                />
                <div className="mt-3">
                  <DecisionButtons busy={reviewing} onDecide={(d) => void decide(registration, d)} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {notice ? <Notice tone={notice.tone} title="Student registration" message={notice.text} /> : null}
    </section>
  );
}

export const REGISTERED_SIGNATURE_NOTICE =
  'Your Profile signature will be snapshotted and affixed to the designated panelist signature field in the official defense application form when you provide the required approval. Updating your Profile signature later never changes already-approved documents.';

/* -------------------------------------------------------------------------- */
/* Panel member registration (own record)                                      */
/* -------------------------------------------------------------------------- */

export function PanelRegistrationCard() {
  const { data: registration, isLoading, refetch } = useGetPanelRegistrationQuery();
  const { data: profile } = useGetProfileQuery();
  const [submitRegistration, { isLoading: submitting }] = useSubmitPanelRegistrationMutation();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState('');
  const [notice, setNotice] = useState<NoticeState>(null);
  const seeded = useRef(false);
  const departmentOptions = useDepartmentOptions(department, registration ? [registration.department] : []);

  useEffect(() => {
    if (!registration || seeded.current) return;
    seeded.current = true;
    setFullName(registration.full_name || '');
    setEmail(registration.email || '');
    setDepartment(registration.department || '');
  }, [registration]);

  const hasSignature = Boolean(profile?.has_signature || registration?.has_signature);

  const submit = async () => {
    setNotice(null);
    if (!fullName.trim()) { setNotice({ tone: 'error', text: 'Full name is required.' }); return; }
    if (!email.trim() || !email.includes('@')) { setNotice({ tone: 'error', text: 'A valid email is required.' }); return; }
    if (!department.trim()) { setNotice({ tone: 'error', text: 'Department is required.' }); return; }
    if (!hasSignature) {
      setNotice({ tone: 'error', text: 'Add your signature on your Profile page first, then submit panel registration.' });
      return;
    }
    const body = new FormData();
    body.append('full_name', fullName.trim());
    body.append('email', email.trim());
    body.append('department', department.trim());
    try {
      await submitRegistration(body).unwrap();
      setNotice({ tone: 'success', text: 'Panel registration submitted. A Department Head must approve it before you can accept panel assignments.' });
      await refetch();
    } catch (error) {
      setNotice({ tone: 'error', text: workflowErrorText(error) });
    }
  };

  if (isLoading) {
    return (
      <section className="rk-card p-5 sm:p-6" aria-label="Panel registration">
        <ActionSpinner label="Loading panel registration" />
      </section>
    );
  }

  const status = registration?.status;

  return (
    <section className="rk-card space-y-4 p-5 sm:p-6" aria-label="Panel registration">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 font-sans text-base font-bold text-ink"><FiUsers /> Panel registration</h3>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-mutedSlate">
            Department Head approval of this registration is required before you can accept panel
            invitations or review defenses. When you formally approve a defense, your registered
            e-signature is affixed to the official defense application form.
          </p>
        </div>
        {status ? <StatusBadge status={status} /> : null}
      </div>

      {registration && (
        <dl className="grid gap-2 rounded-xl border-brandBorder bg-brandSurface/60 p-4 text-xs sm:grid-cols-2">
          <div><dt className="font-bold text-mutedSlate">Full name</dt><dd className="mt-0.5 text-ink">{registration.full_name}</dd></div>
          <div><dt className="font-bold text-mutedSlate">Email</dt><dd className="mt-0.5 text-ink">{registration.email}</dd></div>
          <div><dt className="font-bold text-mutedSlate">Department</dt><dd className="mt-0.5 text-ink">{registration.department}</dd></div>
          <div><dt className="font-bold text-mutedSlate">Submitted</dt><dd className="mt-0.5 text-ink">{formatDateTime(registration.submitted_at)}</dd></div>
          {registration.reviewed_at ? (
            <div><dt className="font-bold text-mutedSlate">Reviewed</dt><dd className="mt-0.5 text-ink">{formatDateTime(registration.reviewed_at)}</dd></div>
          ) : null}
          <div>
            <dt className="font-bold text-mutedSlate">E-signature</dt>
            <dd className="mt-1">
              {registration.has_signature
                ? <PanelSignatureImage registrationId={registration.registration_id} />
                : <span className="text-[#9c2b2b]">No signature on file</span>}
            </dd>
          </div>
          {!!registration.decision_reason && (
            <div className="sm:col-span-2"><dt className="font-bold text-danger">Department Head reason</dt><dd className="mt-0.5 text-[#9c2b2b]">{registration.decision_reason}</dd></div>
          )}
        </dl>
      )}

      {status === 'submitted' && (
        <Notice tone="warning" title="Pending Department Head approval" message="You cannot accept panel assignments until your registration is approved." />
      )}
      {status === 'approved' && (
        <Notice tone="success" title="Panel registration approved" message="You are eligible to accept panel invitations and review defenses." />
      )}
      {!registration && (
        <Notice tone="info" title="Registration required" message="Complete the form below to register as a panel member. Your saved Profile signature will be used for this registration." />
      )}
      <Notice tone="warning" title="How your signature is used" message={REGISTERED_SIGNATURE_NOTICE} />

      <div className="space-y-4 border-t border-brandBorder pt-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="panel-reg-name" className={labelClass}>Full name *</label>
            <input id="panel-reg-name" value={fullName} onChange={(e) => setFullName(e.target.value)} disabled={submitting} placeholder="Full name as it should appear on defense forms" className={workflowInputClass} />
          </div>
          <div>
            <label htmlFor="panel-reg-email" className={labelClass}>Email *</label>
            <input id="panel-reg-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={submitting} placeholder="you@example.com" className={workflowInputClass} />
          </div>
        </div>
        <div>
          <label htmlFor="panel-reg-department" className={labelClass}>Department *</label>
          <select id="panel-reg-department" value={department} onChange={(e) => setDepartment(e.target.value)} disabled={submitting} className={workflowInputClass}>
            <option value="">Select department</option>
            {departmentOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </div>
        <div className="rounded-xl border border-brandBorder bg-brandSurface/60 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-mutedSlate">Digital signature (Profile)</p>
          {hasSignature ? (
            <p className="mt-1.5 text-sm text-ink">
              Your saved Profile signature will be used for this registration.{' '}
              <Link href="/profile" className="rk-link">Manage it in your Profile</Link>
            </p>
          ) : (
            <p className="mt-1.5 text-sm text-[#9c2b2b]">
              No signature saved yet.{' '}
              <Link href="/profile" className="rk-link">Add your signature in your Profile first</Link>
            </p>
          )}
        </div>
        <button type="button" onClick={() => void submit()} disabled={submitting} className="rk-btn-primary inline-flex items-center gap-2 disabled:opacity-50">
          {submitting ? <Spinner sm /> : <><FiSend size={15} /> {registration ? 'Resubmit panel registration' : 'Submit panel registration'}</>}
        </button>
      </div>

      {notice ? <Notice tone={notice.tone} title="Panel registration" message={notice.text} /> : null}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Department Head queue: panel registration approval                          */
/* -------------------------------------------------------------------------- */

export function PanelRegistrationReviewQueue() {
  const { data: registrations = [], isLoading, refetch } = useGetDepartmentPanelRegistrationsQuery();
  const [review, { isLoading: reviewing }] = useReviewPanelRegistrationMutation();
  const [reasons, setReasons] = useState<Record<number, string>>({});
  const [notice, setNotice] = useState<NoticeState>(null);

  const decide = async (registrationId: number, decision: RegistrationDecision) => {
    setNotice(null);
    const reason = (reasons[registrationId] ?? '').trim();
    if (decision !== 'approved' && !reason) {
      setNotice({ tone: 'error', text: 'A reason is required when rejecting or requesting revision.' });
      return;
    }
    try {
      await review({ registration_id: registrationId, decision, reason }).unwrap();
      setNotice({ tone: 'success', text: `Panel registration ${decision.replace('_', ' ')}.` });
      await refetch();
    } catch (error) {
      setNotice({ tone: 'error', text: workflowErrorText(error) });
    }
  };

  return (
    <section className="rk-card space-y-4 p-5 sm:p-6" aria-label="Panel registration approvals">
      <div>
        <h3 className="flex items-center gap-2 font-sans text-base font-bold text-ink"><FiUsers /> Panel registrations awaiting Department Head approval</h3>
        <p className="mt-1 text-xs leading-5 text-mutedSlate">
          Only registrations in your department are listed and can be approved. Approval is required
          before a panel member may accept assignments.
        </p>
      </div>
      {isLoading ? <ActionSpinner label="Loading panel registrations" /> : registrations.length === 0 ? (
        <EmptyState title="No panel registrations" description="Panel registrations submitted in your department will appear here." />
      ) : (
        <ul className="space-y-3">
          {registrations.map((registration) => (
            <li key={registration.registration_id} className="rounded-xl border border-brandBorder bg-brandSurface/60 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-ink">{registration.full_name}</p>
                  <p className="mt-0.5 text-xs text-mutedSlate">
                    {registration.email} · {registration.department} · Submitted {formatDateTime(registration.submitted_at)}
                  </p>
                </div>
                <StatusBadge status={registration.status} />
              </div>
              <div className="mt-2 text-xs text-mutedSlate">
                {registration.has_signature
                  ? <PanelSignatureImage registrationId={registration.registration_id} />
                  : <span className="text-[#9c2b2b]">No e-signature on file</span>}
                {!!registration.decision_reason && <span className="block text-[#9c2b2b]">Previous reason: {registration.decision_reason}</span>}
              </div>
              {registration.status === 'submitted' && (
                <>
                  <label htmlFor={`panel-reg-reason-${registration.registration_id}`} className={`${labelClass} mt-3`}>Reason (required to reject / request revision)</label>
                  <textarea
                    id={`panel-reg-reason-${registration.registration_id}`}
                    value={reasons[registration.registration_id] ?? ''}
                    onChange={(e) => setReasons((prev) => ({ ...prev, [registration.registration_id]: e.target.value }))}
                    rows={2}
                    placeholder="Explain the decision when returning this registration…"
                    className={workflowInputClass}
                  />
                  <div className="mt-3">
                    <DecisionButtons busy={reviewing} onDecide={(d) => void decide(registration.registration_id, d)} />
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {notice ? <Notice tone={notice.tone} title="Panel registration" message={notice.text} /> : null}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Pre-account pending registrations (approval creates the login account)      */
/* -------------------------------------------------------------------------- */

/** Authenticated view of a pending panel applicant's e-signature image. */
export function PendingPanelSignatureImage({ pendingId }: { pendingId: number }) {
  const [fetchSignature, { isFetching, error }] = useLazyGetPendingPanelSignatureQuery();
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const toggle = async () => {
    if (url) { setUrl(null); return; }
    try {
      const blob = await fetchSignature(pendingId).unwrap();
      setUrl(URL.createObjectURL(blob));
    } catch {
      // Inline error rendered below.
    }
  };

  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        onClick={() => void toggle()}
        disabled={isFetching}
        className="rk-link inline-flex items-center gap-1 !text-xs disabled:opacity-50"
      >
        <FiEye size={13} aria-hidden /> {isFetching ? 'Loading signature…' : url ? 'Hide e-signature' : 'View e-signature'}
      </button>
      {error ? <span className="text-xs text-[#9c2b2b]">{workflowErrorText(error)}</span> : null}
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="Pending panel applicant e-signature" className="max-h-24 rounded-lg border border-brandBorder bg-white object-contain p-1" />
      ) : null}
    </span>
  );
}

/** Adviser queue for public student registrations submitted before any
 * account exists. Only the assigned Adviser listed here may decide;
 * approval creates the student's login account. */
export function PendingStudentRegistrationQueue() {
  const { data: registrations = [], isLoading, refetch } = useGetPendingStudentQueueQuery();
  const [review, { isLoading: reviewing }] = useReviewPendingStudentRegistrationMutation();
  const [reasons, setReasons] = useState<Record<number, string>>({});
  const [notice, setNotice] = useState<NoticeState>(null);

  const decide = async (registration: PendingRegistrationRecord, decision: RegistrationDecision) => {
    setNotice(null);
    const reason = (reasons[registration.pending_id] ?? '').trim();
    if (decision !== 'approved' && !reason) {
      setNotice({ tone: 'error', text: 'A reason is required when rejecting or requesting revision.' });
      return;
    }
    try {
      await review({ pending_id: registration.pending_id, decision, reason }).unwrap();
      setNotice({
        tone: 'success',
        text: decision === 'approved'
          ? 'Registration approved — the student account has been created and the student can now sign in.'
          : `Registration ${decision.replace('_', ' ')}. No account was created.`,
      });
      await refetch();
    } catch (error) {
      setNotice({ tone: 'error', text: workflowErrorText(error) });
    }
  };

  return (
    <section className="rk-card space-y-4 p-5 sm:p-6" aria-label="Pending student registration applications">
      <div>
        <h3 className="flex items-center gap-2 font-sans text-base font-bold text-ink"><FiUserCheck /> New student registrations assigned to you</h3>
        <p className="mt-1 text-xs leading-5 text-mutedSlate">
          Public student registrations submitted before account creation. Only the assigned Adviser may
          approve, reject, or request revision — approval creates the student&apos;s login account.
        </p>
      </div>
      {isLoading ? <ActionSpinner label="Loading pending registrations" /> : registrations.length === 0 ? (
        <EmptyState title="No pending student registrations" description="Students who select you as their Adviser on the public registration page will appear here for approval." />
      ) : (
        <ul className="space-y-3">
          {registrations.map((registration) => (
            <li key={registration.pending_id} className="rounded-xl border border-brandBorder bg-brandSurface/60 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-ink">{registration.full_name || registration.email}</p>
                  <p className="mt-0.5 text-xs text-mutedSlate">
                    {registration.email} · {registration.department} · Adviser: {registration.adviser_name || 'You'} · Submitted {formatDateTime(registration.submitted_at)}
                  </p>
                </div>
                <StatusBadge status={registration.status} />
              </div>
              {!!registration.proponents?.length && (
                <p className="mt-2 text-xs text-mutedSlate">
                  Proponents ({registration.proponent_count ?? registration.proponents.length}): {registration.proponents.map((p) => `${p.name}${p.is_lead ? ' (lead)' : ''}${p.email ? ` (${p.email})` : ''}${p.student_number ? ` · ${p.student_number}` : ''}`).join('; ')}
                </p>
              )}
              {!!registration.decision_reason && (
                <p className="mt-2 text-xs text-mutedSlate">Previous decision reason: {registration.decision_reason}</p>
              )}
              {registration.status === 'submitted' && (
                <>
                  <label htmlFor={`pending-student-reason-${registration.pending_id}`} className={`${labelClass} mt-3`}>Reason (required to reject / request revision)</label>
                  <textarea
                    id={`pending-student-reason-${registration.pending_id}`}
                    value={reasons[registration.pending_id] ?? ''}
                    onChange={(e) => setReasons((prev) => ({ ...prev, [registration.pending_id]: e.target.value }))}
                    rows={2}
                    placeholder="Explain the decision when returning this registration…"
                    className={workflowInputClass}
                  />
                  <div className="mt-3">
                    <DecisionButtons busy={reviewing} onDecide={(d) => void decide(registration, d)} />
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {notice ? <Notice tone={notice.tone} title="Student registration" message={notice.text} /> : null}
    </section>
  );
}

/** Department Head queue for public panel registrations submitted before
 * account creation, scoped to the Department Head's department. Approval
 * creates the panel login account and its PanelRegistration record. */
export function PendingPanelRegistrationQueue() {
  const { data: registrations = [], isLoading, refetch } = useGetPendingPanelQueueQuery();
  const [review, { isLoading: reviewing }] = useReviewPendingPanelRegistrationMutation();
  const [reasons, setReasons] = useState<Record<number, string>>({});
  const [notice, setNotice] = useState<NoticeState>(null);

  const decide = async (pendingId: number, decision: RegistrationDecision) => {
    setNotice(null);
    const reason = (reasons[pendingId] ?? '').trim();
    if (decision !== 'approved' && !reason) {
      setNotice({ tone: 'error', text: 'A reason is required when rejecting or requesting revision.' });
      return;
    }
    try {
      await review({ pending_id: pendingId, decision, reason }).unwrap();
      setNotice({
        tone: 'success',
        text: decision === 'approved'
          ? 'Panel registration approved — the panel account has been created and the applicant can now sign in.'
          : `Panel registration ${decision.replace('_', ' ')}. No account was created.`,
      });
      await refetch();
    } catch (error) {
      setNotice({ tone: 'error', text: workflowErrorText(error) });
    }
  };

  return (
    <section className="rk-card space-y-4 p-5 sm:p-6" aria-label="Pending panel registration applications">
      <div>
        <h3 className="flex items-center gap-2 font-sans text-base font-bold text-ink"><FiUsers /> New panel registrations in your department</h3>
        <p className="mt-1 text-xs leading-5 text-mutedSlate">
          Public panel registrations submitted before account creation. Only the Department Head of the
          selected department may approve, reject, or request revision — approval creates the panel account.
        </p>
      </div>
      {isLoading ? <ActionSpinner label="Loading pending panel registrations" /> : registrations.length === 0 ? (
        <EmptyState title="No pending panel registrations" description="Panel applicants who select your department on the public registration page will appear here for approval." />
      ) : (
        <ul className="space-y-3">
          {registrations.map((registration) => (
            <li key={registration.pending_id} className="rounded-xl border border-brandBorder bg-brandSurface/60 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-ink">{registration.full_name}</p>
                  <p className="mt-0.5 text-xs text-mutedSlate">
                    {registration.email} · {registration.department} · Submitted {formatDateTime(registration.submitted_at)}
                  </p>
                </div>
                <StatusBadge status={registration.status} />
              </div>
              <div className="mt-2 text-xs text-mutedSlate">
                {registration.has_signature
                  ? <PendingPanelSignatureImage pendingId={registration.pending_id} />
                  : <span className="text-[#9c2b2b]">No e-signature on file</span>}
                {!!registration.decision_reason && <span className="block">Previous reason: {registration.decision_reason}</span>}
              </div>
              {registration.status === 'submitted' && (
                <>
                  <label htmlFor={`pending-panel-reason-${registration.pending_id}`} className={`${labelClass} mt-3`}>Reason (required to reject / request revision)</label>
                  <textarea
                    id={`pending-panel-reason-${registration.pending_id}`}
                    value={reasons[registration.pending_id] ?? ''}
                    onChange={(e) => setReasons((prev) => ({ ...prev, [registration.pending_id]: e.target.value }))}
                    rows={2}
                    placeholder="Explain the decision when returning this registration…"
                    className={workflowInputClass}
                  />
                  <div className="mt-3">
                    <DecisionButtons busy={reviewing} onDecide={(d) => void decide(registration.pending_id, d)} />
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {notice ? <Notice tone={notice.tone} title="Panel registration" message={notice.text} /> : null}
    </section>
  );
}
