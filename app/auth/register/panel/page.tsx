import Link from 'next/link';

import {
  PanelPublicRegistrationForm,
  PublicRegistrationShell,
} from '@/components/common/auth/PublicRegistrationForms';

export default function PanelRegistrationPage() {
  return (
    <PublicRegistrationShell
      title="Register as a Panel Member"
      intro="Your registration will be submitted to the Department Head of your selected department. Your RKIVE account will only be created after approval."
    >
      <PanelPublicRegistrationForm />
      <p className="mt-6 text-center text-sm text-slate-600">
        Registering as a student instead?{' '}
        <Link href="/auth/register/student" className="font-semibold text-[#142F63] hover:underline">
          Register as a Student
        </Link>
        {' · '}
        <Link href="/auth/login" className="font-semibold text-[#142F63] hover:underline">
          Sign in
        </Link>
      </p>
    </PublicRegistrationShell>
  );
}
