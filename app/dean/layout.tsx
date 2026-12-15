import type { Metadata } from 'next';
import RequireAuth from '@/components/utils/RequireAuth';

export const metadata: Metadata = {
  title: 'Dean Final Approval | RKIVE',
  description: 'Dean final approval for recommended defense applications.',
};

export default function DeanLayout({ children }: { children: React.ReactNode }) {
  // Dean final approval only. Admin accounts are never allowed here;
  // the backend restricts final approval to the Dean role.
  return <RequireAuth allow={['dean']}>{children}</RequireAuth>;
}
