'use client';

import FacultySidebar from '@/components/common/faculty/FacultySidebar';
import PanelBreadcrumbs from '@/components/common/panel/PanelBreadcrumbs';
import NotificationsPage from '@/components/common/workflow/NotificationsPage';

export default function FacultyNotificationsPage() {
  return (
    <NotificationsPage
      sidebar={<FacultySidebar />}
      notificationsHref="/faculty/notifications"
      dashboardHref="/faculty"
      eyebrow="Faculty workspace"
      subtitle="Invitations, approvals, schedule updates, and other activity relevant to your assigned faculty roles."
      breadcrumbs={<PanelBreadcrumbs items={[{ label: 'Faculty Overview', href: '/faculty' }, { label: 'Notifications' }]} />}
      maxWidth="max-w-4xl"
    />
  );
}
