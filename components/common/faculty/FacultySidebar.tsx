'use client';

import { useAccountDepartment } from '@/hooks/useAccountDepartment';

import {
  BarChart3, CalendarDays, ClipboardCheck, ClipboardList, ContactRound, GraduationCap,
  Inbox, Layers, LayoutDashboard, ShieldCheck, Users, CalendarClock,
} from 'lucide-react';
import AppSidebar, { type SidebarSection } from '@/components/common/workflow/AppSidebar';
import { OutstandingBadge, useWorkspaceTasks } from '@/components/common/panel/ReviewCounts';
import { useAppSelector } from '@/redux/hooks';

export default function FacultySidebar() {
  const { roles } = useAppSelector(state => state.auth);
  const department = useAccountDepartment();
  const panel = roles.includes('panel');
  const head = roles.includes('department_head');
  const dean = roles.includes('dean');
  const home = '/faculty/dashboard';
  const { personal, counts } = useWorkspaceTasks(panel, head, dean);
  const sections: SidebarSection[] = [{
    label: 'Workspace',
    items: [
      { name: 'Dashboard', href: home, icon: LayoutDashboard, exact: true },
      { name: 'Defense Calendar', href: '/faculty/calendar', icon: CalendarDays },
      ...(panel ? [{ name: 'My Availability', href: '/faculty/availability', icon: CalendarClock }] : []),
    ],
  }];
  if (panel) sections.push({
    label: 'Panel / Adviser', collapsible: true,
    items: [
      { name: 'Registrations', href: '/faculty/registrations', icon: GraduationCap, badge: <OutstandingBadge count={personal?.registrations} /> },
      { name: 'My students', href: '/faculty/students', icon: Users },
      { name: 'Academic requests', href: '/faculty/academic-requests', icon: ClipboardCheck,
        badge: <OutstandingBadge count={personal && personal.nominations + personal.concept + personal.proposal + personal.final} /> },
    ],
  });
  if (head) sections.push({
    label: 'Department Head', collapsible: true,
    items: [
      { name: 'Student monitoring', href: '/faculty/student-monitoring', icon: GraduationCap },
      ...(!dean ? [{ name: 'Faculty directory', href: '/faculty/directory', icon: ContactRound }] : []),
      { name: 'Faculty registration', href: '/faculty/pending-panel-registrations', related: ['/faculty/panel-registrations'], icon: ShieldCheck,
        badge: <OutstandingBadge count={(counts.panels ?? 0) + (counts.newPanels ?? 0)} /> },
      { name: 'Approval center', href: '/faculty/approvals', related: ['/faculty/approvals/nominations'], icon: ClipboardList,
        badge: <OutstandingBadge count={(counts.applications ?? 0) + (counts.nominations ?? 0)} /> },
      { name: 'Research reports', href: '/faculty/reports', icon: BarChart3 },
    ],
  });
  if (dean) sections.push({
    label: 'Dean', collapsible: true,
    items: [
      { name: 'Final approvals', href: '/faculty/awaiting-dean', icon: Inbox, badge: <OutstandingBadge count={counts.dean} /> },
      { name: 'All applications', href: '/faculty/all-applications', icon: Layers },
      { name: 'Faculty directory', href: '/faculty/directory', icon: ContactRound },
    ],
  });
  return <AppSidebar workspaceLabel="Faculty workspace" homeHref={home} navLabel="Faculty navigation"
    footerNote={department && <span className="font-medium text-blue-100">{department}</span>}
    sections={sections} />;
}
