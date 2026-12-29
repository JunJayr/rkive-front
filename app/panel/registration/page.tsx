import PanelSidebar from '@/components/common/panel/Sidebar';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import { PanelRegistrationCard } from '@/components/common/workflow/Registrations';

export default function PanelRegistrationPage() {
  return (
    <DashboardShell sidebar={<PanelSidebar />} notificationsHref="/faculty/notifications" dashboardHref="/faculty/dashboard">
      <PanelRegistrationCard />
    </DashboardShell>
  );
}
