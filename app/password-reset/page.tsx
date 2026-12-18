import type { Metadata } from 'next';
import PasswordReset from './PasswordResetForm';

export const metadata: Metadata = {
  title: 'Reset password | RKIVE',
  description: 'Request a password reset link for your account or registration.',
};

export default function Page() {
  return <PasswordReset />;
}
