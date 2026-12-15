'use client';

import {
  Award,
  BadgeCheck,
  Bookmark,
  CalendarDays,
  ClipboardCheck,
  FileCheck2,
  FileText,
  LayoutDashboard,
  Search,
  Shield,
  SquareCheckBig,
  Upload,
  Users,
} from 'lucide-react';

import AppSidebar, { type SidebarSection } from '@/components/common/workflow/AppSidebar';
import { useAppSelector } from '@/redux/hooks';

/** Student workspace sidebar — thin configuration over the shared AppSidebar. */
export default function Sidebar() {
  const auth = useAppSelector((state) => state.auth);

  const sections: SidebarSection[] = [
    {
      label: 'Workspace',
      items: [
        { name: 'Dashboard', href: '/user', icon: LayoutDashboard, exact: true },
        { name: 'Academic Registration', href: '/user/academic-registration', icon: ClipboardCheck },
        { name: 'Browse Research', href: '/user/search', icon: Search },
        { name: 'My Collection', href: '/user/bookmarks', icon: Bookmark },
        { name: 'Submit Manuscript', href: '/user/submit-study', icon: Upload },
        { name: 'Defense Schedule', href: '/user/schedule', icon: CalendarDays },
      ],
    },
    {
      label: 'Research workflow',
      items: [
        { name: 'Panel Nomination', href: '/user/panel-nomination', icon: Users },
        { name: 'Concept Defense', href: '/user/defense-application/concept', icon: FileText },
        { name: 'Proposal Defense', href: '/user/defense-application/proposal', icon: FileCheck2 },
        { name: 'Final Defense', href: '/user/defense-application/final', icon: Award },
      ],
    },
  ];

  const portalItems: SidebarSection['items'] = [];
  if (auth.isSuperuser || auth.isDepartmentHead || auth.isHeadDept || auth.canAssignPanels) {
    portalItems.push({ name: 'Department Head Portal', href: '/department-head', icon: Shield });
  }
  if (auth.isDean || auth.accountType === 'dean') {
    portalItems.push({ name: 'Dean Final Approval', href: '/dean', icon: BadgeCheck });
  }
  if (auth.isPanel || auth.isFaculty || auth.isSuperuser || auth.isStaff) {
    portalItems.push({ name: 'Panel / Adviser Workspace', href: '/panel', icon: SquareCheckBig });
  }
  if (portalItems.length) {
    sections.push({ label: 'Academic portals', items: portalItems });
  }

  return (
    <AppSidebar
      workspaceLabel="Student workspace"
      homeHref="/user"
      sections={sections}
      navLabel="Student navigation"
    />
  );
}
