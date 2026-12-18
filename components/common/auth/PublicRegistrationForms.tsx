'use client';

import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import SignaturePad from '@/components/common/workflow/SignaturePad';
import {
  useGetPublicAdvisersQuery, useGetPublicDepartmentsQuery,
  type PendingProponent, type PublicAdviserOption,
} from '@/redux/features/authApiSlice';
import AuthLayout, { AuthAlert, AuthHeading, BackToLogin } from './AuthLayout';
import { Field, PasswordPair } from './AuthFields';
import { authMessage, authRequest } from './request';

export interface Applicant {
  kind: 'student' | 'panel';
  status: 'submitted' | 'revision_required' | 'rejected' | 'approved';
  full_name: string;
  email: string;
  department: string;
  authority: string;
  reason: string;
  submitted_at: string | null;
  form?: {
    first_name: string;
    last_name: string;
    proponents: PendingProponent[];
    has_signature: boolean;
  };
}

function AdviserField({ department, initial }: { department: string; initial?: Applicant }) {
  const { data = [], isLoading, isError, refetch } = useGetPublicAdvisersQuery(undefined, { skip: !!initial });
  if (initial) return <Field name="adviser" label="Assigned Adviser" value={initial.authority} readOnly />;
  const groups = new Map<string, PublicAdviserOption[]>();
  for (const adviser of data) {
    const name = adviser.department?.trim() || 'Other departments';
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name)!.push(adviser);
  }
  const names = [...groups.keys()].sort((a, b) =>
    Number(b.toLowerCase() === department.toLowerCase()) - Number(a.toLowerCase() === department.toLowerCase())
    || a.localeCompare(b));
  return (
    <div className="auth-field">
      <label htmlFor="adviser">Assigned Adviser</label>
      <select id="adviser" name="adviser_id" defaultValue="" required aria-describedby="adviser-hint">
        <option disabled value="">{isLoading ? 'Loading advisers…' : 'Select your Adviser'}</option>
        {names.map(name => <optgroup key={name} label={name}>
          {groups.get(name)?.map(a => <option key={a.faculty_id} value={a.faculty_id}>
            {a.name}{a.title ? ` — ${a.title}` : ''}
          </option>)}
        </optgroup>)}
      </select>
      <p className="auth-hint" id="adviser-hint">You can select an Adviser from any department.</p>
      {(isError || (!isLoading && !data.length)) &&
        <button type="button" className="auth-action" onClick={() => refetch()}>No advisers available. Try again</button>}
    </div>
  );
}

function Proponents({ rows, change }: { rows: PendingProponent[]; change: (rows: PendingProponent[]) => void }) {
  function update(index: number, value: Partial<PendingProponent>) {
    change(rows.map((row, i) => i === index ? { ...row, ...value } : row));
  }
  return (
    <fieldset className="auth-fields">
      <legend>Research proponents</legend>
      <p className="auth-hint">List yourself and your group members, starting with the lead proponent.</p>
      {rows.map((row, i) => (
        <div className="auth-proponent" key={i} role="group" aria-labelledby={`proponent-${i}`}>
          <div className="auth-row">
            <strong id={`proponent-${i}`}>{i === 0 ? 'Lead proponent' : `Proponent ${i + 1}`}</strong>
            {rows.length > 1 && <button type="button" className="auth-action" aria-label={`Remove proponent ${i + 1}`}
              onClick={() => change(rows.filter((_, j) => j !== i))}><Trash2 size={15} aria-hidden /> Remove</button>}
          </div>
          <Field name={`name-${i}`} label="Full name" required value={row.name} autoComplete="off"
            onChange={e => update(i, { name: e.target.value })} />
          <div className="auth-pair">
            <Field name={`email-${i}`} label="Email (optional)" type="email" value={row.email || ''} autoComplete="off"
              onChange={e => update(i, { email: e.target.value })} />
            <Field name={`number-${i}`} label="Student number (optional)" value={row.student_number || ''} autoComplete="off"
              onChange={e => update(i, { student_number: e.target.value })} />
          </div>
        </div>
      ))}
      <button className="auth-action" type="button" onClick={() => change([...rows, { name: '' }])}>
        <Plus size={17} aria-hidden /> Add proponent
      </button>
    </fieldset>
  );
}

function Signature({ saved, onChange }: { saved?: boolean; onChange: (file: File | null) => void }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [padKey, resetPad] = useState(0);
  return (
    <fieldset className="auth-fields">
      <legend>Electronic signature</legend>
      {saved && <p className="auth-hint">Your signature is on file. Draw or upload a new one only to replace it.</p>}
      <SignaturePad key={padKey} hint="Draw with a mouse, finger, or stylus." onChange={file => {
        if (fileInput.current) fileInput.current.value = '';
        onChange(file);
      }} />
      <div className="auth-field">
        <label htmlFor="signature">Or upload a signature image</label>
        <input ref={fileInput} id="signature" type="file" accept="image/png,image/jpeg,image/gif,image/webp"
          aria-describedby="file-hint" onChange={e => {
            resetPad(key => key + 1);
            onChange(e.target.files?.[0] || null);
          }} />
        <p className="auth-hint" id="file-hint">PNG, JPG, GIF or WebP · Maximum 5 MB</p>
      </div>
    </fieldset>
  );
}

export default function RegistrationForm({ kind, initial, cancel }: {
  kind: Applicant['kind']; initial?: Applicant; cancel?: () => void;
}) {
  const student = kind === 'student';
  const reviewer = student ? 'selected Adviser' : 'Department Head';
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [department, setDepartment] = useState(initial?.department ?? '');
  const [rows, setRows] = useState<PendingProponent[]>(() =>
    [...(initial?.form?.proponents ?? [])].sort((a, b) => Number(!!b.is_lead) - Number(!!a.is_lead)));
  const [signature, setSignature] = useState<File | null>(null);
  const { data: departments = [], isLoading, isError, refetch } = useGetPublicDepartmentsQuery();
  const top = useRef<HTMLDivElement>(null);
  const [seed, setSeed] = useState({ name: initial?.full_name, email: initial?.email });

  function go(next: number, message = '') {
    setError(message);
    setStep(next);
    requestAnimationFrame(() => {
      top.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'instant' });
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? '').trim();
    const first = text('first_name'), last = text('last_name'), email = text('email');
    const name = `${first} ${last}`.trim();
    if (step === 1) {
      if (!(first && last) && (student || !text('full_name'))) return go(1, 'Enter your name.');
      if (data.get('password') !== data.get('re_password')) return go(1, 'The passwords do not match.');
      if (initial && (email.toLowerCase() !== initial.email.toLowerCase() || data.get('password')) && !data.get('current_password')) {
        return go(1, 'Enter your current password to change your email or password.');
      }
      if (student) {
        if (!rows.length) setRows([{ name, email }]);
        else if (rows[0].name === seed.name && rows[0].email === seed.email)
          setRows([{ ...rows[0], name, email }, ...rows.slice(1)]);
        setSeed({ name, email });
      }
      return go(2);
    }
    if (student && rows.some(row => !row.name.trim())) return go(2, 'Enter a name for every proponent.');
    if (!student && !signature && !initial?.form?.has_signature) return go(2, 'Draw or upload your signature.');
    if (signature && signature.size > 5 * 1024 * 1024) return go(2, 'Choose a signature image smaller than 5 MB.');
    const account = {
      first_name: first, last_name: last, email, department,
      password: String(data.get('password')), re_password: String(data.get('re_password')),
      ...(initial && { original_email: initial.email, current_password: String(data.get('current_password')) }),
    };
    const endpoint = `registration/public/${initial ? 'resubmit' : kind}/`;
    setBusy(true);
    setError('');
    try {
      if (student) {
        await authRequest(endpoint, {
          ...account, adviser_id: initial ? undefined : Number(text('adviser_id')),
          proponents: rows.map((row, i) => ({ ...row, is_lead: i === 0 })),
        });
      } else {
        const body = new FormData();
        Object.entries(account).forEach(([key, value]) => body.append(key, value));
        body.append('full_name', text('full_name') || name);
        if (signature) body.append('signature', signature);
        await authRequest(endpoint, body);
      }
      localStorage.removeItem('rkive-status-start');
      go(3);
    } catch (err) {
      const message = authMessage(err);
      go(/password|email address/i.test(message) && !/proponent/i.test(message) ? 1 : 2, message);
    } finally {
      setBusy(false);
    }
  }

  if (step === 3) return (
    <AuthLayout>
      <div ref={top} tabIndex={-1}>
        <p className="auth-status auth-success"><CheckCircle2 aria-hidden /> {initial ? 'Registration resubmitted' : 'Submission received'}</p>
        <AuthHeading title="Check your registration">
          New {student ? 'student' : 'panel member'} applications go to your {reviewer} for approval.
          Sign in with your registered email and password to check the status or make requested changes.
        </AuthHeading>
        {!initial && <p className="auth-hint mb-5">If you already registered, your original credentials and application are unchanged.</p>}
        <Link className="auth-button" href="/auth/login" replace>Back to sign in <ArrowRight size={18} aria-hidden /></Link>
      </div>
    </AuthLayout>
  );

  return (
    <AuthLayout wide>
      <div ref={top} tabIndex={-1}>
        <AuthHeading title={`${student ? 'Student' : 'Panel member'} registration`}>
          Your {reviewer} will review your application before you can access RKIVE.
        </AuthHeading>
        <p className="auth-status">Step {step} of 2 · {step === 1 ? 'Account information' : student ? 'Academic information' : 'Department and signature'}</p>
        {initial?.reason && <p className="auth-note">{initial.reason}</p>}
        <AuthAlert message={error} />
      </div>
      <form method="post" onSubmit={submit}>
        <div hidden={step !== 1}>
          <fieldset className="auth-fields">
            <legend className="sr-only">Account information</legend>
            <div className="auth-pair">
              <Field name="first_name" label="First name" autoComplete="given-name" defaultValue={initial?.form?.first_name} required={student} />
              <Field name="last_name" label="Last name" autoComplete="family-name" defaultValue={initial?.form?.last_name} required={student} />
            </div>
            {!student && <Field name="full_name" label="Full name for academic records" defaultValue={initial?.full_name}
              placeholder="Defaults to your first and last name" autoComplete="name" />}
            <Field name="email" label="Email address" type="email" required defaultValue={initial?.email} autoComplete="email" />
            {initial && <Field name="current_password" type="password" label="Current password (only to change email or password)" autoComplete="current-password" />}
            <PasswordPair optional={!!initial} />
          </fieldset>
        </div>
        <div hidden={step !== 2}>
          <fieldset disabled={step !== 2} className="auth-fields">
            <legend>{student ? 'Department and Adviser' : 'Department'}</legend>
            <div className="auth-field">
              <label htmlFor="department">Your department</label>
              <select id="department" name="department" required value={department} onChange={e => setDepartment(e.target.value)}>
                <option disabled value="">{isLoading ? 'Loading departments…' : 'Select your department'}</option>
                {department && !departments.some(d => d.name === department) && <option>{department}</option>}
                {departments.map(d => <option key={d.department_id} value={d.name}>{d.name}{d.code && ` (${d.code})`}</option>)}
              </select>
              {(isError || (!isLoading && !departments.length)) &&
                <button type="button" className="auth-action" onClick={() => refetch()}>No departments available. Try again</button>}
            </div>
            {student && <AdviserField department={department} initial={initial} />}
          </fieldset>
          <fieldset disabled={step !== 2} className="min-w-0">
            {student ? <Proponents rows={rows} change={setRows} /> :
              <Signature saved={initial?.form?.has_signature} onChange={setSignature} />}
          </fieldset>
        </div>
        <div className="auth-actions">
          {step === 2 && <button type="button" className="auth-button auth-secondary" onClick={() => go(1)} disabled={busy}>Previous</button>}
          <button className="auth-button" type="submit" disabled={busy} aria-busy={busy}>
            {busy ? 'Submitting…' : step === 1 ? 'Continue' : initial ? 'Resubmit registration' : 'Submit registration'}
            <ArrowRight size={18} aria-hidden />
          </button>
        </div>
      </form>
      {cancel ? <button className="auth-back" onClick={cancel} disabled={busy}>Back to status</button> : <>
        <BackToLogin />
        <p className="text-center"><Link className="auth-link" href={`/auth/register/${student ? 'panel' : 'student'}`}>
          Register as {student ? 'Panel Member' : 'Student'}
        </Link></p>
      </>}
    </AuthLayout>
  );
}
