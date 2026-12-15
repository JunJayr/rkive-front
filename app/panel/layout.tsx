import { RequireAuth } from '@/components/utils';

interface Props {
  children: React.ReactNode;
}

export default function Layout({ children }: Props) {
  // Panel / Adviser workspace. Department Heads acting as an assigned
  // adviser may also enter; Admin has no academic workspace access.
  return <RequireAuth allow={['panel', 'department_head']}>{children}</RequireAuth>;
}
