import Link from 'next/link';

import {
  PublicRegistrationShell,
  StudentPublicRegistrationForm,
} from '@/components/common/auth/PublicRegistrationForms';

export default function StudentRegistrationPage() {
  return (
    <PublicRegistrationShell
      title="Register as a Student"
      intro="Your registration will be submitted to your selected Adviser for approval. Your RKIVE account will only be created after your Adviser approves your registration."
    >
      <StudentPublicRegistrationForm />
      <p className="mt-6 text-center text-sm text-slate-600">
        Not a student?{' '}
        <Link href="/auth/register/panel" className="font-semibold text-[#142F63] hover:underline">
          Register as a Panel Member
        </Link>
        {' · '}
        <Link href="/auth/login" className="font-semibold text-[#142F63] hover:underline">
          Sign in
        </Link>
      </p>
    </PublicRegistrationShell>
  );
}
