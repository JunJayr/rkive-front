'use client';

import {
  Bell,
  CalendarDays,
  Inbox,
  Layers,
  LayoutDashboard,
} from 'lucide-react';

import AppSidebar from '@/components/common/workflow/AppSidebar';

/** Dean sidebar — configuration over the shared AppSidebar. */
export default function DeanSidebar() {
  return (
    <AppSidebar
      workspaceLabel="Dean portal"
      homeHref="/dean"
      navLabel="Dean navigation"
      footerNote="Final approval is restricted to Dean accounts by the backend. Ordinary administrator accounts cannot approve here."
      sections={[
        {
          label: 'Final approval',
          items: [
            { name: 'Final Approvals', href: '/dean', icon: LayoutDashboard, exact: true },
            { name: 'Awaiting Dean', href: '/dean#awaiting-dean', icon: Inbox },
            { name: 'All Applications', href: '/dean#all-applications', icon: Layers },
          ],
        },
        {
          label: 'Oversight',
          items: [
            { name: 'Schedules', href: '/dean#schedules', icon: CalendarDays },
            { name: 'Notifications', href: '/dean#notifications', icon: Bell },
          ],
        },
      ]}
    />
  );
}
