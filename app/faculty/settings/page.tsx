'use client';

import ProfilePage from '@/app/profile/page';
import { redirect } from 'next/navigation';
import { useAppSelector } from '@/redux/hooks';

export default function FacultySettingsPage() {
  const panel = useAppSelector(state => state.auth.roles.includes('panel'));
  if (panel) redirect('/panel/settings');
  return <ProfilePage />;
}
