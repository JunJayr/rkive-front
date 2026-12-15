'use client';

import {
  Building2,
  LayoutDashboard,
  ScrollText,
  Users,
} from 'lucide-react';

import AppSidebar from '@/components/common/workflow/AppSidebar';

/** Superadmin sidebar — configuration over the shared AppSidebar. */
export default function Sidebar() {
  return (
    <AppSidebar
      workspaceLabel="System owner"
      homeHref="/superadmin"
      navLabel="Superadmin navigation"
      sections={[
        {
          label: 'System owner',
          items: [
            { name: 'System Overview', href: '/superadmin', icon: LayoutDashboard, exact: true },
            { name: 'Departments & Heads', href: '/superadmin/departments', icon: Building2 },
            { name: 'Accounts & Privileged Access', href: '/superadmin/users', icon: Users },
            { name: 'Audit Logs', href: '/superadmin/audit-logs', icon: ScrollText },
          ],
        },
      ]}
    />
  );
}
