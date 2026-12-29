import FacultySidebar from '@/components/common/faculty/FacultySidebar';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import { StudentRegistrationReviewQueue } from '@/components/common/workflow/Registrations';

export default function AdviserRegistrations() {
  return (
    <DashboardShell sidebar={<FacultySidebar />} notificationsHref="/faculty/notifications" dashboardHref="/faculty/dashboard" maxWidth="max-w-6xl">
      <DashboardHeader eyebrow="Panel / Adviser" title="Student Registration Requests" />
      <StudentRegistrationReviewQueue includeApplications />
    </DashboardShell>
  );
}
