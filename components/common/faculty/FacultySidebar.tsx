'use client';

import {
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  GraduationCap,
  Inbox,
  Layers,
  LayoutDashboard,
  ShieldCheck,
  Users,
} from 'lucide-react';

import AppSidebar, { type SidebarItem, type SidebarSection } from '@/components/common/workflow/AppSidebar';
import { OutstandingBadge, useReviewCounts, useFacultyCounts } from '@/components/common/panel/ReviewCounts';
import { useAppSelector } from '@/redux/hooks';
import { hasRole, type Role } from '@/constants/rbac';

/**
 * Unified faculty navigation. Panel/Adviser, Department Head and Dean
 * sections are rendered only when that role is explicitly assigned; a
 * multi-role account sees the combined navigation with no duplicate items.
 */
export default function FacultySidebar() {
  const roles = useAppSelector((state) => state.auth.roles) as Role[];
  const department = useAppSelector((state) => state.auth.department);
  const panel = hasRole(roles, 'panel');
  const home = panel ? '/panel/dashboard' : '/faculty';
  const counts = useReviewCounts(!panel);
  const pending = useFacultyCounts(hasRole(roles, 'department_head'), hasRole(roles, 'dean'));
  const total = counts && counts.nominations + counts.concept + counts.proposal + counts.final;

  const sections: SidebarSection[] = [
    {
      label: 'Workspace',
      items: [{ name: 'Dashboard', href: home, icon: LayoutDashboard, exact: true }],
    },
  ];

  if (panel) {
    sections.push({
      label: 'Panel / Adviser',
      items: [
        { name: 'Student Registration Requests', href: '/panel/registrations', icon: GraduationCap, badge: <OutstandingBadge count={counts?.registrations} /> },
        { name: 'Assigned Students', href: '/panel/students', icon: Users },
        {
          name: 'Academic Requests',
          href: '/panel/reviews',
          icon: ClipboardCheck,
          badge: total ? <OutstandingBadge count={total} /> : null,
        },
        { name: 'My Defense Schedules', href: '/panel/schedules', icon: CalendarDays },
      ],
    });
  }

  if (hasRole(roles, 'department_head')) {
    sections.push({
      label: 'Department Administration',
      items: [
        { name: 'Student Monitoring', href: '/faculty/student-registrations', icon: GraduationCap },
        { name: 'Panel Registrations', href: '/faculty/panel-registrations', badge: <OutstandingBadge count={pending.panels} />, icon: ShieldCheck },
        { name: 'New Panel Registrations', href: '/faculty/pending-panel-registrations', badge: <OutstandingBadge count={pending.newPanels} />, icon: ShieldCheck },
        { name: 'Nominations', href: '/faculty/nominations', badge: <OutstandingBadge count={pending.nominations} />, icon: Users },
        { name: 'Defense Applications', href: '/faculty/applications', badge: <OutstandingBadge count={pending.applications} />, icon: ClipboardList },
        { name: 'Department Schedules', href: '/faculty/schedules', badge: <OutstandingBadge count={pending.schedules} />, icon: CalendarDays },
      ],
    });
  }

  if (hasRole(roles, 'dean')) {
    sections.push({
      label: 'Dean Final Approval',
      items: [
        { name: 'Awaiting Dean', href: '/faculty/awaiting-dean', badge: <OutstandingBadge count={pending.dean} />, icon: Inbox },
        { name: 'All Applications', href: '/faculty/all-applications', icon: Layers },
        { name: 'Schedules', href: '/faculty/dean-schedules', icon: CalendarDays },
      ],
    });
  }

  // Deduplicate nav entries by href+name for combined roles.
  const seen = new Set<string>();
  const deduped = sections.map((section) => {
    const items = section.items.filter((item: SidebarItem) => {
      const key = `${item.href}|${item.name}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return { ...section, items };
  }).filter((section) => section.items.length > 0);

  return (
    <AppSidebar
      workspaceLabel={panel && roles.length === 1 ? 'Panel Workspace' : 'Faculty workspace'}
      homeHref={home}
      navLabel="Faculty navigation"
      footerNote={
        hasRole(roles, 'department_head') && department ? (
          <>
            <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-blue-200/60">
              Department Head scope
            </span>
            <span className="mt-0.5 block font-semibold text-white">{department}</span>
          </>
        ) : undefined
      }
      sections={deduped}
    />
  );
}
