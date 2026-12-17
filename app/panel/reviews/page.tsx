'use client';

import PanelSidebar from '@/components/common/panel/Sidebar';
import PanelBreadcrumbs from '@/components/common/panel/PanelBreadcrumbs';
import { AdviserNominationReviews } from '@/components/common/workflow/NominationReviews';
import {
  PendingStudentRegistrationQueue,
  StudentRegistrationReviewQueue,
} from '@/components/common/workflow/Registrations';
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
        subtitle="Registrations and nominations assigned to you for review. Only the assigned Adviser may decide each item."
      />

      <div className="space-y-6">
        <PendingStudentRegistrationQueue />
        <StudentRegistrationReviewQueue />
        <AdviserNominationReviews />
      </div>
    </DashboardShell>
  );
}
