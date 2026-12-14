import type { Metadata } from 'next';
import RequireAuth from '@/components/utils/RequireAuth';

export const metadata: Metadata = {
  title: 'Dean Final Approval | RKIVE',
  description: 'Dean final approval for recommended defense applications.',
};

export default function DeanLayout({ children }: { children: React.ReactNode }) {
  // Dean final approval only. Ordinary Admin accounts are intentionally not
  // allowed; Superadmin oversight access is retained (backend also restricts
  // the final-approval endpoint to Dean / Superadmin).
  return <RequireAuth allow={['dean', 'superadmin']}>{children}</RequireAuth>;
}
