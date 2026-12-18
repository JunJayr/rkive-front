'use client';

import { use, useState } from 'react';
import AuthLayout, { AuthAlert, AuthHeading, BackToLogin } from '@/components/common/auth/AuthLayout';
import { AuthError, authMessage, authRequest } from '@/components/common/auth/request';

export default function Activation({ params }: { params: Promise<{ uid: string; token: string }> }) {
  const { uid, token } = use(params);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  async function activate() {
    setBusy(true);
    setError('');
    try {
      await authRequest('users/activation/', { uid, token });
      setDone(true);
    } catch (err) {
      setError(err instanceof AuthError && [400, 403].includes(err.status)
        ? 'This link is expired or already used. Try signing in or contact your administrator.' : authMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthLayout>
      <AuthHeading title={done ? 'Account activated' : 'Activate your account'}>
        {done ? 'You can now sign in to RKIVE.' : 'Confirm that you want to activate the RKIVE account your administrator created for you.'}
      </AuthHeading>
      <AuthAlert message={error} />
      {!done && <button className="auth-button" disabled={busy} onClick={activate}>{busy ? 'Activating…' : 'Activate account'}</button>}
      <BackToLogin />
    </AuthLayout>
  );
}
