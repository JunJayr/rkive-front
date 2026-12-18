import RegistrationForm from '@/components/common/auth/PublicRegistrationForms';

export const metadata = { title: 'Panel member registration | RKIVE' };

export default function PanelRegistrationPage() {
  return <RegistrationForm kind="panel" />;
}
