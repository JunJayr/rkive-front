'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import {
  PanelPublicRegistrationForm,
  PublicRegistrationShell,
  StudentPublicRegistrationForm,
} from '@/components/common/auth/PublicRegistrationForms';
import { Notice } from '@/components/common/Feedback';
import Spinner from '@/components/common/Spinner';
import { formatDateTime, workflowErrorText } from '@/components/common/workflow/errors';
import {
  useLookupPendingRegistrationMutation,
  type PendingRegistrationRecord,
} from '@/redux/features/authApiSlice';

const inputClass = 'rk-input';
const labelClass = 'rk-label';
const PENDING_STORAGE_KEY = 'rkive-pending-registration';

export default function ContinueRegistrationPage() {
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [record, setRecord] = useState<PendingRegistrationRecord | null>(null);
  const [searchedToken, setSearchedToken] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [lookup, { isLoading }] = useLookupPendingRegistrationMutation();

  // Prefill from the token saved on this device at submission time.
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(PENDING_STORAGE_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved) as { email?: string; edit_token?: string };
      if (parsed.email) setEmail(parsed.email);
      if (parsed.edit_token) setToken(parsed.edit_token);
    } catch {
      // Ignore malformed local storage; the applicant can type the token.
    }
  }, []);

  const onLookup = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setRecord(null);
    try {
      const result = await lookup({ email: email.trim(), edit_token: token.trim() }).unwrap();
      setRecord(result);
      setSearchedToken(token.trim());
    } catch (err) {
      setError(workflowErrorText(err));
    }
  };

  const editable = record && (record.status === 'revision_required' || record.status === 'rejected');

  return (
    <PublicRegistrationShell
      title="Continue a pending registration"
      intro="Enter the email address and recovery token shown when you submitted your registration. Your account is created only after approval — there is nothing to sign in to yet."
    >
      <form onSubmit={onLookup} className="space-y-4">
        {error ? <Notice tone="error" title="Registration not found" message={error} /> : null}
        <div>
          <label htmlFor="continue-email" className={labelClass}>Email address</label>
          <input id="continue-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className={inputClass} autoComplete="email" placeholder="name@university.edu" />
        </div>
        <div>
          <label htmlFor="continue-token" className={labelClass}>Recovery token</label>
          <input id="continue-token" value={token} onChange={(e) => setToken(e.target.value)} required className={inputClass} placeholder="Token shown after submission" />
        </div>
        <button
          type="submit"
          disabled={isLoading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#142F63] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#1D407B] disabled:opacity-60"
        >
          {isLoading ? <Spinner sm /> : null}
          Retrieve my registration
        </button>
      </form>

      {record ? (
        <div className="mt-6 space-y-4">
          <div className="rounded-xl border border-brandBorder bg-brandSurface/60 px-4 py-3 text-xs leading-5 text-slate-700">
            <p><span className="font-bold">Status:</span> {record.status.replace('_', ' ')}</p>
            <p><span className="font-bold">Applicant:</span> {record.full_name || record.email} ({record.email})</p>
            <p><span className="font-bold">Department:</span> {record.department}</p>
            {record.kind === 'student' ? (
              <p><span className="font-bold">Assigned Adviser:</span> {record.adviser_name || '—'} · <span className="font-bold">Proponents:</span> {record.proponent_count ?? record.proponents?.length ?? 0}</p>
            ) : null}
            <p><span className="font-bold">Submitted:</span> {formatDateTime(record.submitted_at)} · <span className="font-bold">Attempt:</span> {record.attempts ?? 1}</p>
            {record.decision_reason ? (
              <p><span className="font-bold">Reviewer reason:</span> {record.decision_reason}</p>
            ) : null}
          </div>

          {record.status === 'submitted' ? (
            <Notice
              tone="info"
              title="Awaiting approval"
              message={
                record.kind === 'student'
                  ? 'Your registration is with your assigned Adviser for review. It cannot be edited while it is awaiting approval, and no login account exists until the Adviser approves it.'
                  : 'Your registration is with the Department Head of your selected department for review. It cannot be edited while it is awaiting approval, and no login account exists until the Department Head approves it.'
              }
            />
          ) : editable ? (
            record.kind === 'student' ? (
              <StudentPublicRegistrationForm
                key={`${record.pending_id}-${record.attempts}`}
                initial={record}
                pendingId={record.pending_id}
                editToken={searchedToken}
              />
            ) : (
              <PanelPublicRegistrationForm
                key={`${record.pending_id}-${record.attempts}`}
                initial={record}
                pendingId={record.pending_id}
                editToken={searchedToken}
              />
            )
          ) : null}
        </div>
      ) : null}

      <p className="mt-6 text-center text-sm text-slate-600">
        <Link href="/auth/login" className="font-semibold text-[#142F63] hover:underline">
          Back to sign in
        </Link>
      </p>
    </PublicRegistrationShell>
  );
}
