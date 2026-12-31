import RequireAuth from '@/components/utils/RequireAuth';

export default function DirectoryLayout({ children }: { children: React.ReactNode }) {
  return <RequireAuth allow={['department_head', 'dean']}>{children}</RequireAuth>;
}
