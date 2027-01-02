'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import AuthLayout, { AuthAlert, AuthHeading, BackToLogin } from '@/components/common/auth/AuthLayout';
import { Field, PasswordPair } from '@/components/common/auth/AuthFields';
import { authMessage, authRequest } from '@/components/common/auth/request';

export default function PasswordResetForm({ link }: { link?: { uid: string; token: string } }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (link && form.get('password') !== form.get('re_password')) {
      setError('The passwords do not match.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (link) {
        await authRequest('users/reset_password_confirm/', {
          ...link, new_password: form.get('password'), re_new_password: form.get('re_password'),
        });
        sessionStorage.removeItem('rkive-status-start');
      } else {
        await authRequest('users/reset_password/', { email: String(form.get('email')).trim().toLowerCase() });
      }
      setDone(true);
    } catch (err) {
      setError(authMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthLayout>
      {done ? (
        <div role="status">
          <AuthHeading title={link ? 'Password updated' : 'Check your email'}>
            {link ? 'Sign in with your new password to continue.' :
              'If an account or registration matches your email, you’ll receive a reset link. Check your spam folder if it doesn’t arrive.'}
          </AuthHeading>
        </div>
      ) : <>
        <AuthHeading title={link ? 'Set a new password' : 'Forgot your password?'}>
          {link ? 'Choose a password you haven’t used before.' :
            'Enter the email you used to register. We’ll send you a link to reset your password.'}
        </AuthHeading>
        <AuthAlert message={error} />
        <form method="post" className="auth-stack" onSubmit={onSubmit}>
          {link ? <PasswordPair /> :
            <Field name="email" type="email" label="Email address" autoComplete="email" placeholder="name@university.edu" required />}
          <button className="auth-button" disabled={busy} aria-busy={busy}>
            {link ? (busy ? 'Updating…' : 'Update password') : (busy ? 'Sending…' : 'Send reset link')}
          </button>
          {link && error && <Link className="auth-link text-center" href="/password-reset">Request a new link</Link>}
        </form>
      </>}
      <BackToLogin />
    </AuthLayout>
  );
}
