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
import { getRegistrationGate } from '@/components/common/workflow/registrationGate';
import { useGetStudentRegistrationQuery } from '@/redux/features/authApiSlice';
import { useAppSelector } from '@/redux/hooks';

/** Student workspace sidebar — thin configuration over the shared AppSidebar. */
export default function Sidebar() {
  const auth = useAppSelector((state) => state.auth);
  const { data: registration } = useGetStudentRegistrationQuery();
  const gate = getRegistrationGate(registration);
  // Panel Nomination (and the downstream defense stages) stay locked until
  // the assigned Adviser approves the student's Academic Registration.
  // The backend enforces the same rule; this mirrors it in navigation.
  const workflowLocked = Boolean(registration) && !gate.isApproved;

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
        { name: 'Panel Nomination', href: '/user/panel-nomination', icon: Users, locked: workflowLocked, lockedHint: gate.message },
        { name: 'Concept Defense', href: '/user/defense-application/concept', icon: FileText, locked: workflowLocked, lockedHint: gate.message },
        { name: 'Proposal Defense', href: '/user/defense-application/proposal', icon: FileCheck2, locked: workflowLocked, lockedHint: gate.message },
        { name: 'Final Defense', href: '/user/defense-application/final', icon: Award, locked: workflowLocked, lockedHint: gate.message },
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
