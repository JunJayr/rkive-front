'use client';

import {
  BookOpen,
  Building2,
  CalendarDays,
  CalendarRange,
  MapPin,
  FileCheck2,
  FileText,
  LayoutDashboard,
  Network,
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
            { name: 'Panel & adviser links', href: '/admin/faculty', icon: Network },
          ],
        },
        {
          label: 'Administration',
          items: [
            { name: 'Accounts & Roles', href: '/admin/users', icon: Users },
            { name: 'Departments', href: '/admin/departments', icon: Building2 },
            { name: 'Defense Venues', href: '/admin/venues', icon: MapPin },
            { name: 'Academic Years', href: '/admin/academic-years', icon: CalendarRange },
            { name: 'Audit logs', href: '/admin/audit-logs', icon: ScrollText },
          ],
        },
        {
          label: 'Forms & settings',
          items: [
            { name: 'ISO Application Form', href: '/admin/forms/application', icon: FileText },
            { name: 'ISO Panel Nomination', href: '/admin/forms/nomination', icon: FileCheck2 },
            { name: 'Settings & Templates', href: '/admin/settings', icon: Settings },
          ],
        },
      ]}
    />
  );
}
