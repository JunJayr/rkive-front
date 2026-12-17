'use client';

import Link from 'next/link';
import { useMemo, useState, type ReactNode } from 'react';
import { FiCopy, FiCheck, FiPlus, FiTrash2 } from 'react-icons/fi';

import Footer from '@/components/common/Footer';
import { Notice } from '@/components/common/Feedback';
import Spinner from '@/components/common/Spinner';
import SignaturePad from '@/components/common/workflow/SignaturePad';
import { workflowErrorText } from '@/components/common/workflow/errors';
import {
  useGetPublicAdvisersQuery,
  useGetPublicDepartmentsQuery,
  useResubmitPendingPanelRegistrationMutation,
  useResubmitPendingStudentRegistrationMutation,
  useSubmitPendingPanelRegistrationMutation,
  useSubmitPendingStudentRegistrationMutation,
  type PendingRegistrationRecord,
} from '@/redux/features/authApiSlice';

const inputClass = 'rk-input';
const labelClass = 'rk-label';
const primaryButtonClass =
  'inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#142F63] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#1D407B] disabled:opacity-60';
const PENDING_STORAGE_KEY = 'rkive-pending-registration';

interface ProponentRow {
  name: string;
  email: string;
  student_number: string;
}

function rememberPending(email: string, editToken: string, kind: string, pendingId: number) {
  try {
    window.localStorage.setItem(
      PENDING_STORAGE_KEY,
      JSON.stringify({ email, edit_token: editToken, kind, pending_id: pendingId }),
    );
  } catch {
    // Storage is a convenience only; the token is shown to the applicant.
  }
}

/** Public auth page shell matching the login/register visual identity. */
export function PublicRegistrationShell({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen flex-col">
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage:
            "url('https://pbs.twimg.com/media/Egbd8bVWAAEtEzP?format=jpg&name=4096x4096')",
        }}
        aria-hidden="true"
      />
      <div className="absolute inset-0 bg-gradient-to-br from-[#142F63]/85 via-[#142F63]/65 to-slate-900/70" aria-hidden="true" />

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
        <div className="w-full max-w-2xl">
          <div className="mb-6 text-center text-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img alt="RKIVE logo" src="/logo.png" className="mx-auto h-16 w-auto drop-shadow-sm sm:h-20" />
            <p className="mt-4 text-xs font-bold uppercase tracking-[0.22em] text-amber-300">Research Repository</p>
          </div>

          <div className="rounded-3xl border border-white/20 bg-white/95 p-6 shadow-2xl shadow-slate-900/20 backdrop-blur sm:p-8">
            <h1 className="text-center text-lg font-bold text-[#142F63]">{title}</h1>
            <p className="mt-3 rounded-xl border border-blue-100 bg-blue-50 px-3 py-2.5 text-center text-[11px] leading-5 text-blue-900">
              {intro}
            </p>
            <div className="mt-6">{children}</div>
          </div>
        </div>
      </main>

      <div className="relative z-10">
        <Footer />
      </div>
    </div>
  );
}

/** Confirmation shown after submission: approval is still pending and no
 * login account exists yet. The recovery token is displayed once. */
export function PendingSubmissionConfirmation({
  kind,
  email,
  editToken,
}: {
  kind: 'student' | 'panel';
  email: string;
  editToken?: string;
}) {
  const [copied, setCopied] = useState(false);
  const copyToken = async () => {
    if (!editToken) return;
    try {
      await navigator.clipboard.writeText(editToken);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-4">
      <Notice
        tone="success"
        title="Registration submitted — awaiting approval"
        message={
          kind === 'student'
            ? 'Your registration was submitted to your selected Adviser. Your RKIVE account will only be created after your Adviser approves your registration, so please wait for approval before signing in.'
            : 'Your registration was submitted to the Department Head of your selected department. Your RKIVE account will only be created after approval, so please wait for approval before signing in.'
        }
      />
      {editToken ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
          <p className="text-sm font-bold text-amber-900">Save your registration recovery token</p>
          <p className="mt-1 text-xs leading-5 text-amber-900">
            If your registration is returned for revision, you will need this token (with your email
            address: <span className="font-semibold">{email}</span>) to retrieve and correct it. It is
            shown only once here.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <code className="max-w-full break-all rounded-lg bg-white px-3 py-2 text-xs font-semibold text-slate-800 ring-1 ring-amber-200">
              {editToken}
            </code>
            <button
              type="button"
              onClick={() => void copyToken()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-amber-900 transition hover:bg-amber-100"
            >
              {copied ? <FiCheck size={13} aria-hidden /> : <FiCopy size={13} aria-hidden />}
              {copied ? 'Copied' : 'Copy token'}
            </button>
          </div>
        </div>
      ) : null}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Link href="/auth/register/continue" className="inline-flex flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-[#142F63] transition hover:bg-slate-50">
          Continue a pending registration
        </Link>
        <Link href="/auth/login" className="inline-flex flex-1 items-center justify-center rounded-xl bg-[#142F63] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#1D407B]">
          Back to sign in
        </Link>
      </div>
      <p className="text-center text-xs text-slate-500">
        Do not sign in yet — your account is created only after approval.
      </p>
    </div>
  );
}

function RevisionNotice({ initial }: { initial?: PendingRegistrationRecord | null }) {
  if (!initial?.decision_reason) return null;
  return (
    <Notice
      tone="warning"
      title={`Your ${initial.kind} registration was returned for revision`}
      message={initial.decision_reason}
    />
  );
}

/* -------------------------------------------------------------------------- */
/* Student: account + academic registration in one public form                 */
/* -------------------------------------------------------------------------- */

export function StudentPublicRegistrationForm({
  initial = null,
  pendingId,
  editToken,
}: {
  initial?: PendingRegistrationRecord | null;
  pendingId?: number;
  editToken?: string;
}) {
  const isResubmit = Boolean(pendingId && editToken);
  const { data: departments = [] } = useGetPublicDepartmentsQuery();
  const { data: advisers = [] } = useGetPublicAdvisersQuery();
  const [submitNew, { isLoading: submittingNew }] = useSubmitPendingStudentRegistrationMutation();
  const [resubmit, { isLoading: resubmitting }] = useResubmitPendingStudentRegistrationMutation();
  const submitting = submittingNew || resubmitting;

  const [firstName, setFirstName] = useState(initial?.first_name ?? '');
  const [lastName, setLastName] = useState(initial?.last_name ?? '');
  const [email, setEmail] = useState(initial?.email ?? '');
  const [password, setPassword] = useState('');
  const [rePassword, setRePassword] = useState('');
  const [department, setDepartment] = useState(initial?.department ?? '');
  const [adviserId, setAdviserId] = useState(initial?.adviser_id ? String(initial.adviser_id) : '');
  const [proponents, setProponents] = useState<ProponentRow[]>(() =>
    initial?.proponents?.length
      ? initial.proponents.map((p) => ({
          name: p.name ?? '',
          email: p.email ?? '',
          student_number: p.student_number ?? '',
        }))
      : [{ name: '', email: '', student_number: '' }],
  );
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ token?: string; email: string } | null>(null);

  const sortedAdvisers = useMemo(() => {
    const dept = department.trim().toLowerCase();
    return [...advisers].sort((a, b) => {
      const am = (a.department ?? '').trim().toLowerCase() === dept ? 0 : 1;
      const bm = (b.department ?? '').trim().toLowerCase() === dept ? 0 : 1;
      return am - bm || a.name.localeCompare(b.name);
    });
  }, [advisers, department]);

  const updateProponent = (index: number, field: keyof ProponentRow, value: string) => {
    setProponents((rows) => rows.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  };

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const rows = proponents
      .map((r) => ({ name: r.name.trim(), email: r.email.trim(), student_number: r.student_number.trim() }))
      .filter((r) => r.name);
    if (!firstName.trim() || !lastName.trim()) return setError('First and last name are required.');
    if (!email.trim()) return setError('Email address is required.');
    if (!isResubmit && !password) return setError('Password is required.');
    if (password && password !== rePassword) return setError('Passwords do not match.');
    if (!department.trim()) return setError('Select your department.');
    if (!isResubmit && !adviserId) return setError('Select your assigned Adviser.');
    if (rows.length === 0) return setError('Add at least one proponent (yourself as lead).');

    const body = {
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      email: email.trim(),
      department: department.trim(),
      proponents: rows.map((row, i) => ({ ...row, is_lead: i === 0 })),
      ...(password ? { password, re_password: rePassword } : {}),
      ...(isResubmit ? {} : { adviser_id: Number(adviserId) }),
    };
    try {
      if (isResubmit) {
        await resubmit({ pending_id: Number(pendingId), edit_token: String(editToken), body }).unwrap();
        setDone({ email: email.trim() });
      } else {
        const result = await submitNew(body).unwrap();
        rememberPending(result.email, result.edit_token, 'student', result.pending_id);
        setDone({ token: result.edit_token, email: result.email });
      }
    } catch (err) {
      setError(workflowErrorText(err));
    }
  };

  if (done) {
    return <PendingSubmissionConfirmation kind="student" email={done.email} editToken={done.token ?? editToken} />;
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <RevisionNotice initial={initial} />
      {error ? <Notice tone="error" title="Registration not submitted" message={error} /> : null}

      <fieldset className="space-y-4">
        <legend className="text-sm font-bold text-[#142F63]">Account information</legend>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="student-first-name" className={labelClass}>First name</label>
            <input id="student-first-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} required className={inputClass} autoComplete="given-name" />
          </div>
          <div>
            <label htmlFor="student-last-name" className={labelClass}>Last name</label>
            <input id="student-last-name" value={lastName} onChange={(e) => setLastName(e.target.value)} required className={inputClass} autoComplete="family-name" />
          </div>
        </div>
        <div>
          <label htmlFor="student-email" className={labelClass}>Email address</label>
          <input id="student-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className={inputClass} autoComplete="email" placeholder="name@university.edu" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="student-password" className={labelClass}>Password</label>
            <input id="student-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required={!isResubmit} className={inputClass} autoComplete="new-password" />
          </div>
          <div>
            <label htmlFor="student-re-password" className={labelClass}>Confirm password</label>
            <input id="student-re-password" type="password" value={rePassword} onChange={(e) => setRePassword(e.target.value)} required={!isResubmit && Boolean(password)} className={inputClass} autoComplete="new-password" />
          </div>
        </div>
        {isResubmit ? <p className="rk-hint">Leave the password fields blank to keep your current password.</p> : null}
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-sm font-bold text-[#142F63]">Academic registration</legend>
        <div>
          <label htmlFor="student-department" className={labelClass}>Department</label>
          <select id="student-department" value={department} onChange={(e) => setDepartment(e.target.value)} required className={inputClass}>
            <option value="" disabled>Select your department</option>
            {department && !departments.some((d) => d.name === department) ? (
              <option value={department}>{department}</option>
            ) : null}
            {departments.map((d) => (
              <option key={d.department_id} value={d.name}>{d.name}{d.code ? ` (${d.code})` : ''}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="student-adviser" className={labelClass}>Assigned Adviser</label>
          <select
            id="student-adviser"
            value={adviserId}
            onChange={(e) => setAdviserId(e.target.value)}
            required={!isResubmit}
            disabled={isResubmit}
            className={inputClass}
          >
            <option value="" disabled>Select your assigned Adviser</option>
            {adviserId && !sortedAdvisers.some((a) => String(a.faculty_id) === adviserId) ? (
              <option value={adviserId}>{initial?.adviser_name || 'Assigned Adviser'}</option>
            ) : null}
            {sortedAdvisers.map((a) => (
              <option key={a.faculty_id} value={a.faculty_id}>
                {a.name}{a.title ? ` — ${a.title}` : ''}{a.department ? ` (${a.department})` : ''}
              </option>
            ))}
          </select>
          <p className="rk-hint">
            Only eligible Faculty with a Panel/Adviser account are listed. Your selected Adviser
            must approve your registration before your account is created.
            {isResubmit ? ' The assigned Adviser stays the same for this resubmission.' : ''}
          </p>
        </div>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-bold text-[#142F63]">Proponents</legend>
        <p className="rk-hint">Add yourself and your group members. The first proponent is the lead proponent.</p>
        {proponents.map((row, index) => (
          <div key={index} className="rounded-xl border border-brandBorder bg-brandSurface/60 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold text-[#142F63]">
                Proponent {index + 1}{index === 0 ? ' (lead)' : ''}
              </span>
              {proponents.length > 1 ? (
                <button
                  type="button"
                  onClick={() => setProponents((rows) => rows.filter((_, i) => i !== index))}
                  className="rk-link inline-flex items-center gap-1 !text-xs"
                >
                  <FiTrash2 size={12} aria-hidden /> Remove
                </button>
              ) : null}
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <div>
                <label htmlFor={`proponent-name-${index}`} className={labelClass}>Full name</label>
                <input id={`proponent-name-${index}`} value={row.name} onChange={(e) => updateProponent(index, 'name', e.target.value)} className={inputClass} placeholder="Full name" />
              </div>
              <div>
                <label htmlFor={`proponent-email-${index}`} className={labelClass}>Email</label>
                <input id={`proponent-email-${index}`} type="email" value={row.email} onChange={(e) => updateProponent(index, 'email', e.target.value)} className={inputClass} placeholder="Email address" />
              </div>
              <div>
                <label htmlFor={`proponent-number-${index}`} className={labelClass}>Student number</label>
                <input id={`proponent-number-${index}`} value={row.student_number} onChange={(e) => updateProponent(index, 'student_number', e.target.value)} className={inputClass} placeholder="Student number" />
              </div>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() => setProponents((rows) => [...rows, { name: '', email: '', student_number: '' }])}
          className="rk-btn-secondary rk-btn-sm inline-flex items-center gap-1.5"
        >
          <FiPlus size={14} aria-hidden /> Add proponent
        </button>
      </fieldset>

      <button type="submit" disabled={submitting} className={primaryButtonClass}>
        {submitting ? <Spinner sm /> : null}
        {isResubmit ? 'Correct and resubmit registration' : 'Submit registration for Adviser approval'}
      </button>
    </form>
  );
}

/* -------------------------------------------------------------------------- */
/* Panel member: account + panel registration in one public form               */
/* -------------------------------------------------------------------------- */

export function PanelPublicRegistrationForm({
  initial = null,
  pendingId,
  editToken,
}: {
  initial?: PendingRegistrationRecord | null;
  pendingId?: number;
  editToken?: string;
}) {
  const isResubmit = Boolean(pendingId && editToken);
  const { data: departments = [] } = useGetPublicDepartmentsQuery();
  const [submitNew, { isLoading: submittingNew }] = useSubmitPendingPanelRegistrationMutation();
  const [resubmit, { isLoading: resubmitting }] = useResubmitPendingPanelRegistrationMutation();
  const submitting = submittingNew || resubmitting;

  const [firstName, setFirstName] = useState(initial?.first_name ?? '');
  const [lastName, setLastName] = useState(initial?.last_name ?? '');
  const [fullName, setFullName] = useState(initial?.full_name ?? '');
  const [email, setEmail] = useState(initial?.email ?? '');
  const [password, setPassword] = useState('');
  const [rePassword, setRePassword] = useState('');
  const [department, setDepartment] = useState(initial?.department ?? '');
  const [signatureFile, setSignatureFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ token?: string; email: string } | null>(null);

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!fullName.trim() && !(firstName.trim() && lastName.trim())) return setError('Full name is required.');
    if (!email.trim()) return setError('Email address is required.');
    if (!isResubmit && !password) return setError('Password is required.');
    if (password && password !== rePassword) return setError('Passwords do not match.');
    if (!department.trim()) return setError('Select your department.');
    if (!isResubmit && !signatureFile) return setError('Your e-signature is required. Draw it below or upload a signature image.');
    if (isResubmit && !signatureFile && !initial?.has_signature) return setError('Your e-signature is required.');

    const formData = new FormData();
    formData.append('first_name', firstName.trim());
    formData.append('last_name', lastName.trim());
    formData.append('full_name', fullName.trim());
    formData.append('email', email.trim());
    formData.append('department', department.trim());
    if (password) {
      formData.append('password', password);
      formData.append('re_password', rePassword);
    }
    if (signatureFile) formData.append('signature', signatureFile);

    try {
      if (isResubmit) {
        formData.append('edit_token', String(editToken));
        await resubmit({ pending_id: Number(pendingId), body: formData }).unwrap();
        setDone({ email: email.trim() });
      } else {
        const result = await submitNew(formData).unwrap();
        rememberPending(result.email, result.edit_token, 'panel', result.pending_id);
        setDone({ token: result.edit_token, email: result.email });
      }
    } catch (err) {
      setError(workflowErrorText(err));
    }
  };

  if (done) {
    return <PendingSubmissionConfirmation kind="panel" email={done.email} editToken={done.token ?? editToken} />;
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <RevisionNotice initial={initial} />
      {error ? <Notice tone="error" title="Registration not submitted" message={error} /> : null}

      <fieldset className="space-y-4">
        <legend className="text-sm font-bold text-[#142F63]">Account information</legend>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="panel-first-name" className={labelClass}>First name</label>
            <input id="panel-first-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} className={inputClass} autoComplete="given-name" />
          </div>
          <div>
            <label htmlFor="panel-last-name" className={labelClass}>Last name</label>
            <input id="panel-last-name" value={lastName} onChange={(e) => setLastName(e.target.value)} className={inputClass} autoComplete="family-name" />
          </div>
        </div>
        <div>
          <label htmlFor="panel-email" className={labelClass}>Email address</label>
          <input id="panel-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className={inputClass} autoComplete="email" placeholder="name@university.edu" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="panel-password" className={labelClass}>Password</label>
            <input id="panel-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required={!isResubmit} className={inputClass} autoComplete="new-password" />
          </div>
          <div>
            <label htmlFor="panel-re-password" className={labelClass}>Confirm password</label>
            <input id="panel-re-password" type="password" value={rePassword} onChange={(e) => setRePassword(e.target.value)} required={!isResubmit && Boolean(password)} className={inputClass} autoComplete="new-password" />
          </div>
        </div>
        {isResubmit ? <p className="rk-hint">Leave the password fields blank to keep your current password.</p> : null}
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-sm font-bold text-[#142F63]">Panel registration</legend>
        <div>
          <label htmlFor="panel-full-name" className={labelClass}>Full name</label>
          <input id="panel-full-name" value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} placeholder="Full name as registered" autoComplete="name" />
        </div>
        <div>
          <label htmlFor="panel-department" className={labelClass}>Department</label>
          <select id="panel-department" value={department} onChange={(e) => setDepartment(e.target.value)} required className={inputClass}>
            <option value="" disabled>Select your department</option>
            {department && !departments.some((d) => d.name === department) ? (
              <option value={department}>{department}</option>
            ) : null}
            {departments.map((d) => (
              <option key={d.department_id} value={d.name}>{d.name}{d.code ? ` (${d.code})` : ''}</option>
            ))}
          </select>
          <p className="rk-hint">
            Your registration will be reviewed by the Department Head of this department.
            {isResubmit ? ' Changing the department changes the reviewing Department Head.' : ''}
          </p>
        </div>
        <div>
          <span className={labelClass}>E-signature{initial?.has_signature && isResubmit ? ' (already on file — draw or upload to replace it)' : ''}</span>
          <SignaturePad disabled={submitting} onChange={setSignatureFile} />
          <div className="mt-3">
            <label htmlFor="panel-signature-file" className={labelClass}>Or upload a signature image (PNG, JPG, GIF, WEBP)</label>
            <input
              id="panel-signature-file"
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp"
              className="rk-file-input"
              onChange={(e) => setSignatureFile(e.target.files?.[0] ?? null)}
            />
            {signatureFile ? <p className="rk-hint">Signature selected: {signatureFile.name}</p> : null}
          </div>
        </div>
      </fieldset>

      <button type="submit" disabled={submitting} className={primaryButtonClass}>
        {submitting ? <Spinner sm /> : null}
        {isResubmit ? 'Correct and resubmit registration' : 'Submit registration for Department Head approval'}
      </button>
    </form>
  );
}
