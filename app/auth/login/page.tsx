'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import AuthLayout, { AuthAlert, AuthHeading, RegistrationChoices } from '@/components/common/auth/AuthLayout';
import { Field } from '@/components/common/auth/AuthFields';
import useLogin from '@/hooks/use-login';

export default function LoginPage() {
  const { busy, error, checkingSession, onSubmit } = useLogin();
  if (checkingSession) return null;
  return (
    <AuthLayout>
      <AuthHeading title="Welcome back">Sign in to your RKIVE account to continue.</AuthHeading>
      <AuthAlert message={error} />
      <form method="post" className="auth-stack" onSubmit={onSubmit}>
        <Field name="email" type="email" label="Email address" autoComplete="username" placeholder="name@university.edu" required />
        <Field name="password" type="password" label="Password" autoComplete="current-password" placeholder="Enter your password" required />
        <div className="auth-forgot">
          <Link className="auth-action" href="/password-reset">Forgot password?</Link>
        </div>
        <button className="auth-button" type="submit" disabled={busy} aria-busy={busy}>
          {busy ? 'Signing in…' : 'Sign in'} <ArrowRight size={18} aria-hidden />
        </button>
      </form>
      <RegistrationChoices />
    </AuthLayout>
  );
}
