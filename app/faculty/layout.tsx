import type { Metadata } from 'next';
import RequireAuth from '@/components/utils/RequireAuth';

export const metadata: Metadata = {
  title: 'Faculty Workspace | RKIVE',
  description: 'Unified Panel / Adviser, Department Head and Dean workspace.',
};

export default function FacultyLayout({ children }: { children: React.ReactNode }) {
  return <RequireAuth allow={['panel', 'department_head', 'dean']}>{children}</RequireAuth>;
}
