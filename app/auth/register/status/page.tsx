'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CircleCheck, Clock3, FilePenLine, RefreshCw } from 'lucide-react';
import AuthLayout, { AuthAlert, AuthHeading, BackToLogin } from '@/components/common/auth/AuthLayout';
import RegistrationForm, { type Applicant } from '@/components/common/auth/PublicRegistrationForms';
import { authMessage, authRequest } from '@/components/common/auth/request';

const path = 'registration/public/status/';

function StatusSummary({ record }: { record: Applicant }) {
  const { status, kind, full_name, email, department, authority, reason, submitted_at } = record;
  const student = kind === 'student';
  const reviewer = student ? 'Adviser' : 'Department Head';
  const approved = status === 'approved';
  const pending = status === 'submitted';
  const label = approved ? 'Approved' : pending ? `Pending ${reviewer} Approval` :
    status === 'rejected' ? 'Declined' : 'Revision Required';
  const Icon = approved ? CircleCheck : pending ? Clock3 : FilePenLine;
  return <>
    <p className={`auth-status ${approved ? 'auth-success' : ''}`} role="status"><Icon size={20} aria-hidden /> {label}</p>
    {pending ? (
      <AuthHeading title="Your registration is under review">
        Your application is awaiting approval from your {student ? 'selected Adviser' : 'Department Head'}.
        Once approved, you can sign in to access RKIVE.
      </AuthHeading>
    ) : approved ? (
      <AuthHeading title="Your registration is approved">Sign in again to open your {student ? 'student' : 'panel member'} dashboard.</AuthHeading>
    ) : (
      <AuthHeading title={status === 'rejected' ? 'Your registration was declined' : 'Please revise your registration'}>
        Review the feedback from your {reviewer}, then update and resubmit your application.
      </AuthHeading>
    )}
    {reason && <p className="auth-note"><strong>{status === 'rejected' ? 'Decline reason' : 'Requested changes'}: </strong>{reason}</p>}
    <dl className="auth-details">
      <div><dt>Applicant</dt><dd>{full_name}</dd></div>
      <div><dt>Email address</dt><dd>{email}</dd></div>
      <div><dt>Registration type</dt><dd>{student ? 'Student' : 'Panel Member'}</dd></div>
      <div><dt>Department</dt><dd>{department}</dd></div>
      <div><dt>{reviewer}</dt><dd>{authority}</dd></div>
      {submitted_at && <div><dt>Submitted</dt><dd><time dateTime={submitted_at}>
        {new Date(submitted_at).toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' })}
      </time></dd></div>}
    </dl>
  </>;
}

export default function RegistrationStatusPage() {
  const router = useRouter();
  const [record, setRecord] = useState<Applicant>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [updated, setUpdated] = useState('');
  const check = useCallback(async (edit = false) => {
    setBusy(true);
    setError('');
    try {
      setRecord(await authRequest<Applicant>(path + (edit ? '?edit=1' : '')));
      setUpdated(new Date().toLocaleTimeString('en-PH'));
    } catch (err) {
      setRecord(undefined);
      setError(authMessage(err));
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    void check();
    const started = Number(localStorage.getItem('rkive-status-start')) || Date.now();
    // Cookies are shared by tabs. Close stale summaries and edit forms without
    // sending a logout request that could end the other tab's new session.
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'rkive-status-start' || event.key === null) {
        setRecord(undefined);
        location.replace('/auth/login');
      }
    };
    window.addEventListener('storage', onStorage);
    // Remove rendered personal information when the server session times out,
    // even if the applicant leaves the page open without making more requests.
    const timer = window.setTimeout(() => {
      setRecord(undefined);
      setError('Your registration session has expired. Sign in again to continue.');
      if (Number(localStorage.getItem('rkive-status-start')) === started) {
        localStorage.removeItem('rkive-status-start');
      }
    }, Math.max(0, started + 15 * 60 * 1000 - Date.now()));
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('storage', onStorage);
    };
  }, [check]);
  async function leave() {
    setBusy(true);
    setRecord(undefined);
    try {
      await authRequest(path, undefined, 'DELETE');
      localStorage.removeItem('rkive-status-start');
      router.replace('/auth/login');
    } catch (err) {
      setError(authMessage(err));
      setBusy(false);
    }
  }
  if (record?.form) return <RegistrationForm initial={record} kind={record.kind} cancel={() => {
    setRecord(undefined);
    void check();
  }} />;
  const editable = record?.status === 'rejected' || record?.status === 'revision_required';
  return (
    <AuthLayout wide>
      {record ? <StatusSummary record={record} /> : <AuthHeading title="Registration status" />}
      <AuthAlert message={error} />
      <div className="auth-choices">
        {editable && <button type="button" className="auth-button" disabled={busy} onClick={() => check(true)}>
          <FilePenLine size={18} aria-hidden /> Edit and resubmit registration
        </button>}
        {record?.status !== 'approved' && <>
          <button type="button" className={`auth-button ${editable ? 'auth-secondary' : ''}`} disabled={busy} onClick={() => check()}>
            <RefreshCw size={17} aria-hidden /> {busy ? 'Checking…' : 'Check status'}
          </button>
          {record && <p role="status" className="auth-hint text-center">Last checked at {updated}</p>}
        </>}
      </div>
      {record || error ? <button type="button" className="auth-back" disabled={busy} onClick={leave}>
        <ArrowLeft size={16} aria-hidden /> Back to sign in
      </button> : <BackToLogin />}
    </AuthLayout>
  );
}
