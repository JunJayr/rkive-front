'use client';

import Sidebar from '@/components/common/Sidebar';
import NotificationsPage from '@/components/common/workflow/NotificationsPage';

export default function UserNotificationsPage() {
  return (
    <NotificationsPage
      sidebar={<Sidebar />}
      notificationsHref="/user/notifications"
      dashboardHref="/user"
      eyebrow="Student workspace"
      subtitle="Defense updates, schedule notices, and other activity related to your research submissions."
      maxWidth="max-w-4xl"
    />
  );
}
