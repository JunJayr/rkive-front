import RegistrationForm from '@/components/common/auth/PublicRegistrationForms';

export const metadata = { title: 'Student registration | RKIVE' };

export default function StudentRegistrationPage() {
  return <RegistrationForm kind="student" />;
}
