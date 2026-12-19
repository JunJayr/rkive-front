'use client';

import PanelSidebar from '@/components/common/panel/Sidebar';
import PanelBreadcrumbs from '@/components/common/panel/PanelBreadcrumbs';
import NotificationsPage from '@/components/common/workflow/NotificationsPage';

export default function PanelNotificationsPage() {
  return (
    <NotificationsPage
      sidebar={<PanelSidebar />}
      notificationsHref="/panel/notifications"
      dashboardHref="/panel/dashboard"
      eyebrow="Panel Workspace"
      subtitle="Invitations, decisions, schedule updates, and other activity relevant to your panel assignments."
      breadcrumbs={<PanelBreadcrumbs items={[{ label: 'Dashboard', href: '/panel/dashboard' }, { label: 'Notifications' }]} />}
      maxWidth="max-w-4xl"
    />
  );
}
