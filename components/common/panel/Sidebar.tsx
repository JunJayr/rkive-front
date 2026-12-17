'use client';

import {
  BadgeCheck,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  LayoutDashboard,
  Mail,
  Users,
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
            { name: 'My Groups', href: '/panel/groups', icon: Users },
            { name: 'Panel Invitations', href: '/panel#invitations', icon: Mail },
            { name: 'Review Queue', href: '/panel#reviews', icon: ClipboardCheck },
            { name: 'My Registration', href: '/panel/registration', icon: BadgeCheck },
            { name: 'My Schedule', href: '/panel/schedule', icon: CalendarDays },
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
