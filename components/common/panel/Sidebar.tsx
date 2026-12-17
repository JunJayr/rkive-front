'use client';

import {
  Bell,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  LayoutDashboard,
  ListChecks,
  Settings,
  Users,
} from 'lucide-react';

import AppSidebar from '@/components/common/workflow/AppSidebar';

/**
 * Panel / adviser workspace sidebar — configuration over the shared
 * AppSidebar. Every item is a real route (no in-page anchors); panel
 * registration happens before account creation and intentionally has no
 * entry here.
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
        {
          label: 'Account',
          items: [
            { name: 'Notifications', href: '/panel/notifications', icon: Bell },
            { name: 'Profile & Settings', href: '/panel/settings', icon: Settings },
          ],
        },
        {
          label: 'Reference',
          items: [
            { name: 'Repository', href: '/user/search', icon: BookOpen },
          ],
        },
      ]}
    />
  );
}
