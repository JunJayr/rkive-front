'use client';

import {
  BookOpen,
  Building2,
  CalendarDays,
  LayoutDashboard,
  ScrollText,
  Settings,
  Users,
} from 'lucide-react';

import AppSidebar from '@/components/common/workflow/AppSidebar';

/** Research Coordinator (admin) sidebar — configuration over the shared AppSidebar. */
export default function Sidebar() {
  return (
    <AppSidebar
      workspaceLabel="Research Coordinator"
      homeHref="/admin"
      navLabel="Admin navigation"
      sections={[
        {
          label: 'Workspace',
          items: [
            { name: 'Dashboard', href: '/admin', icon: LayoutDashboard, exact: true },
            { name: 'Defense Calendar', href: '/admin/calendar', icon: CalendarDays },
            { name: 'Manuscripts', href: '/admin/manuscript', icon: BookOpen },
          ],
        },
        {
          label: 'Administration',
          items: [
            { name: 'User Management', href: '/admin/users', icon: Users },
            { name: 'Departments', href: '/admin/departments', icon: Building2 },
            { name: 'Audit logs', href: '/admin/audit-logs', icon: ScrollText },
            { name: 'Settings & Templates', href: '/admin/settings', icon: Settings },
          ],
        },
      ]}
    />
  );
}
