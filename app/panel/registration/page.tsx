'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

import PanelSidebar from '@/components/common/panel/Sidebar';
import NotificationsList from '@/components/common/workflow/NotificationsList';
import { PanelRegistrationCard } from '@/components/common/workflow/Registrations';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';

export default function PanelRegistrationPage() {
  return (
    <DashboardShell sidebar={<PanelSidebar />} notificationsHref="/panel#notifications" dashboardHref="/panel" maxWidth="max-w-4xl">
      <Link href="/panel" className="rk-link mb-4 inline-flex items-center gap-1.5 !text-xs">
        <ArrowLeft size={13} aria-hidden /> Panel workspace
      </Link>
      <DashboardHeader
        eyebrow="Panel registration"
        title="Panel Member Registration"
        subtitle="Register with your e-signature. Department Head approval is required before you can accept panel invitations or participate in defense reviews."
      />
      <div className="space-y-6">
        <PanelRegistrationCard />
        <NotificationsList limit={5} />
      </div>
    </DashboardShell>
  );
}
