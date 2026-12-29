'use client';

import FacultySidebar from '@/components/common/faculty/FacultySidebar';
import NotificationsPage from '@/components/common/workflow/NotificationsPage';

export default function FacultyNotificationsPage() {
  return (
    <NotificationsPage
      sidebar={<FacultySidebar />}
      notificationsHref="/faculty/notifications"
      dashboardHref="/faculty/dashboard"
      eyebrow="Faculty workspace"
      subtitle="Invitations, approvals, schedule updates, and other activity relevant to your assigned faculty roles."
      maxWidth="max-w-4xl"
    />
  );
}
