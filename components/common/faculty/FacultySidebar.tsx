'use client';

import {
  BarChart3, Bell, CalendarDays, ClipboardCheck, ClipboardList, ContactRound, GraduationCap,
  Inbox, Layers, LayoutDashboard, ListChecks, ShieldCheck, Users,
} from 'lucide-react';
import AppSidebar, { type SidebarSection } from '@/components/common/workflow/AppSidebar';
import { OutstandingBadge, useWorkspaceTasks } from '@/components/common/panel/ReviewCounts';
import { useAppSelector } from '@/redux/hooks';
import type { FacultyRole } from '@/constants/rbac';

export default function FacultySidebar({ view = 'all' }: { view?: FacultyRole | 'all' }) {
  const { roles, department } = useAppSelector(state => state.auth);
  const visible = (role: FacultyRole) => roles.includes(role) && (view === 'all' || view === role);
  const panel = visible('panel');
  const head = visible('department_head');
  const dean = visible('dean');
  const home = roles.includes('panel') ? '/panel/dashboard' : '/faculty';
  const query = view === 'all' ? '' : `?view=${view}`;
  const { personal, counts, total } = useWorkspaceTasks(panel, head, dean);
  const sections: SidebarSection[] = [{
    label: 'Workspace',
    items: [
      { name: 'Dashboard', href: `${home}${query}`, icon: LayoutDashboard, exact: true },
      { name: 'My tasks', href: `/faculty/tasks${query}`, icon: ListChecks, badge: <OutstandingBadge count={total} /> },
      { name: 'Calendar', href: `/faculty/calendar${query}`, icon: CalendarDays },
      { name: 'Notifications', href: roles.includes('panel') ? '/panel/notifications' : '/faculty/notifications', icon: Bell },
    ],
  }];
  if (panel) sections.push({
    label: 'Panel / Adviser', collapsible: true,
    items: [
      { name: 'Registrations', href: '/panel/registrations', icon: GraduationCap, badge: <OutstandingBadge count={personal?.registrations} /> },
      { name: 'My students', href: '/panel/students', icon: Users },
      { name: 'Academic requests', href: '/panel/reviews', icon: ClipboardCheck,
        badge: <OutstandingBadge count={personal && personal.nominations + personal.concept + personal.proposal + personal.final} /> },
    ],
  });
  if (head) sections.push({
    label: 'Department Head', collapsible: true,
    items: [
      { name: 'Student monitoring', href: '/faculty/student-registrations', icon: GraduationCap },
      { name: 'Faculty directory', href: '/faculty/directory', icon: ContactRound },
      { name: 'Faculty registration', href: '/faculty/pending-panel-registrations', related: ['/faculty/panel-registrations'], icon: ShieldCheck,
        badge: <OutstandingBadge count={(counts.panels ?? 0) + (counts.newPanels ?? 0)} /> },
      { name: 'Approval center', href: '/faculty/applications', related: ['/faculty/nominations'], icon: ClipboardList,
        badge: <OutstandingBadge count={(counts.applications ?? 0) + (counts.nominations ?? 0)} /> },
      { name: 'Defense schedules', href: '/faculty/schedules', icon: CalendarDays },
      { name: 'Research reports', href: '/faculty/reports', icon: BarChart3 },
    ],
  });
  if (dean) sections.push({
    label: 'Dean', collapsible: true,
    items: [
      { name: 'Final approvals', href: '/faculty/awaiting-dean', icon: Inbox, badge: <OutstandingBadge count={counts.dean} /> },
      { name: 'All applications', href: '/faculty/all-applications', icon: Layers },
    ],
  });
  return <AppSidebar workspaceLabel="Faculty workspace" homeHref={home} navLabel="Faculty navigation"
    footerNote={head && department ? <span className="font-medium text-blue-100">{department}</span> : undefined}
    sections={sections} />;
}
