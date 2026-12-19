import { RequireAuth } from '@/components/utils';

export const metadata = { title: 'Panel Workspace | RKIVE' };

interface Props {
  children: React.ReactNode;
}

export default function Layout({ children }: Props) {
  // Panel / Adviser workspace. Department Heads acting as an assigned
  // adviser may also enter; Admin has no academic workspace access.
  return <RequireAuth allow={['panel']}>{children}</RequireAuth>;
}
