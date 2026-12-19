'use client';

import { redirect } from 'next/navigation';
import WorkspaceDashboard from '@/components/common/faculty/WorkspaceDashboard';
import { useAppSelector } from '@/redux/hooks';

export default function FacultyPage() {
  const panel = useAppSelector(state => state.auth.roles.includes('panel'));
  if (panel) redirect('/panel/dashboard');
  return <WorkspaceDashboard />;
}
