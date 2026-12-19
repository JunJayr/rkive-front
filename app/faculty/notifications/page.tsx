'use client';

import FacultySidebar from '@/components/common/faculty/FacultySidebar';
import PanelBreadcrumbs from '@/components/common/panel/PanelBreadcrumbs';
import NotificationsPage from '@/components/common/workflow/NotificationsPage';
import { redirect } from 'next/navigation';
import { useAppSelector } from '@/redux/hooks';

export default function FacultyNotificationsPage() {
  const panel = useAppSelector(state => state.auth.roles.includes('panel'));
  if (panel) redirect('/panel/notifications');
  return (
    <NotificationsPage
      sidebar={<FacultySidebar />}
      notificationsHref="/faculty/notifications"
      dashboardHref="/faculty"
      eyebrow="Faculty workspace"
      subtitle="Invitations, approvals, schedule updates, and other activity relevant to your assigned faculty roles."
      breadcrumbs={<PanelBreadcrumbs items={[{ label: 'Dashboard', href: '/faculty' }, { label: 'Notifications' }]} />}
      maxWidth="max-w-4xl"
    />
  );
}
