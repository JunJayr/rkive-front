'use client';

import PanelSidebar from '@/components/common/panel/Sidebar';
import NotificationsPage from '@/components/common/workflow/NotificationsPage';

export default function PanelNotificationsPage() {
  return (
    <NotificationsPage
      sidebar={<PanelSidebar />}
      notificationsHref="/panel/notifications"
      dashboardHref="/panel/dashboard"
      maxWidth="max-w-4xl"
    />
  );
}
