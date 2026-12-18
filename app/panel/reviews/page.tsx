'use client';

import PanelSidebar from '@/components/common/panel/Sidebar';
import PanelBreadcrumbs from '@/components/common/panel/PanelBreadcrumbs';
import { AdviserNominationReviews } from '@/components/common/workflow/NominationReviews';
import { StudentRegistrationReviewQueue } from '@/components/common/workflow/Registrations';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';

/**
 * Dedicated review queue page: new pre-account student registrations,
 * existing student academic registrations, and panel nomination reviews
 * where this member is the assigned Adviser.
 */
export default function PanelReviewsPage() {
  return (
    <DashboardShell sidebar={<PanelSidebar />} notificationsHref="/panel/notifications" dashboardHref="/panel" maxWidth="max-w-6xl">
      <PanelBreadcrumbs items={[{ label: 'Dashboard', href: '/panel' }, { label: 'Review Queue' }]} />
      <DashboardHeader
        eyebrow="Panel / Adviser workspace"
        title="Review Queue"
        subtitle="Review student registrations and panel nominations assigned to you as Adviser."
      />

      <div className="space-y-6">
        <StudentRegistrationReviewQueue includeApplications />
        <AdviserNominationReviews />
      </div>
    </DashboardShell>
  );
}
