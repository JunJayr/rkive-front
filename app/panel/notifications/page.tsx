'use client';

import PanelSidebar from '@/components/common/panel/Sidebar';
import NotificationsPage from '@/components/common/workflow/NotificationsPage';

export default function PanelNotificationsPage() {
  return (
    <NotificationsPage
      sidebar={<PanelSidebar />}
      notificationsHref="/panel/notifications"
      dashboardHref="/panel/dashboard"
      eyebrow="Panel Workspace"
      subtitle="Invitations, decisions, schedule updates, and other activity relevant to your panel assignments."
      maxWidth="max-w-4xl"
    />
  );
}
