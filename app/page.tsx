import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import AuthLayout, { AuthHeading, RegistrationChoices } from '@/components/common/auth/AuthLayout';

export default function Page() {
  return (
    <AuthLayout>
      <AuthHeading title="RKIVE Research Repository">
        Find approved manuscripts, manage your research group, and track academic defense applications.
      </AuthHeading>
      <Link href="/auth/login" className="auth-button">Sign in to your account <ArrowRight size={18} aria-hidden /></Link>
      <RegistrationChoices />
    </AuthLayout>
  );
}
