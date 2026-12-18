import PasswordResetForm from '../../PasswordResetForm';

export const metadata = { title: 'Set a new password | RKIVE', referrer: 'no-referrer' };

export default async function Page({ params }: { params: Promise<{ uid: string; token: string }> }) {
  return <PasswordResetForm link={await params} />;
}
