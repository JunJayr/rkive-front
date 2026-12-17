'use client';

import {
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  LayoutDashboard,
  ListChecks,
  Users,
} from 'lucide-react';

import AppSidebar from '@/components/common/workflow/AppSidebar';

/**
 * Panel / adviser workspace sidebar — configuration over the shared
 * AppSidebar. Every item is a real route (no in-page anchors); panel
 * registration happens before account creation and intentionally has no
 * entry here. Notifications, profile/settings, and the repository remain
 * available from the header (bell, account menu, and search) rather than
 * duplicated as sidebar entries.
 */
export default function PanelSidebar() {
  return (
    <AppSidebar
      workspaceLabel="Panel workspace"
      homeHref="/panel"
      navLabel="Panel navigation"
      sections={[
        {
          label: 'Workspace',
          items: [
            { name: 'Dashboard', href: '/panel', icon: LayoutDashboard, exact: true },
            { name: 'Assigned Students', href: '/panel/students', icon: Users },
            { name: 'Panel Assignments', href: '/panel/assignments', icon: ClipboardList },
            { name: 'Defense Schedules', href: '/panel/schedules', icon: CalendarDays },
          ],
        },
        {
          label: 'Review & Results',
          items: [
            { name: 'Review Queue', href: '/panel/reviews', icon: ClipboardCheck },
            { name: 'Evaluation and Results', href: '/panel/evaluations', icon: ListChecks },
          ],
        },
      ]}
    />
  );
}
