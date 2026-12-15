'use client';

import {
  BadgeCheck,
  Bell,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  LayoutDashboard,
  Mail,
} from 'lucide-react';

import AppSidebar from '@/components/common/workflow/AppSidebar';

/** Panel / adviser workspace sidebar — configuration over the shared AppSidebar. */
export default function PanelSidebar() {
  return (
    <AppSidebar
      workspaceLabel="Panel workspace"
      homeHref="/panel"
      navLabel="Panel navigation"
      sections={[
        {
          label: 'Review workspace',
          items: [
            { name: 'Dashboard', href: '/panel', icon: LayoutDashboard, exact: true },
            { name: 'Panel Invitations', href: '/panel#invitations', icon: Mail },
            { name: 'Review Queue', href: '/panel#reviews', icon: ClipboardCheck },
            { name: 'My Registration', href: '/panel/registration', icon: BadgeCheck },
            { name: 'My Schedule', href: '/panel/schedule', icon: CalendarDays },
          ],
        },
        {
          label: 'Reference',
          items: [
            { name: 'Notifications', href: '/panel#notifications', icon: Bell },
            { name: 'Repository', href: '/user/search', icon: BookOpen },
          ],
        },
      ]}
    />
  );
}
