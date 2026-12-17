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

import AppSidebar, { type SidebarItem, type SidebarSection } from '@/components/common/workflow/AppSidebar';
import { getRegistrationGate } from '@/components/common/workflow/registrationGate';
import { useGetStudentRegistrationQuery, useGetWorkflowStatusQuery } from '@/redux/features/authApiSlice';
import { useAppSelector } from '@/redux/hooks';

/** Student workspace sidebar — thin configuration over the shared AppSidebar. */
export default function Sidebar() {
  const auth = useAppSelector((state) => state.auth);
  const { data: registration } = useGetStudentRegistrationQuery();
  const { data: workflowStatus } = useGetWorkflowStatusQuery();
  const gate = getRegistrationGate(registration);
  // Panel Nomination (and the downstream defense stages) stay locked until
  // the assigned Adviser approves the student's Academic Registration.
  // The backend enforces the same rule; this mirrors it in navigation.
  const workflowLocked = Boolean(registration) && !gate.isApproved;

  // Beyond the registration gate, each defense stage unlocks only after the
  // previous stage is approved (Panel Nomination -> Concept -> Proposal ->
  // Final). Mirror the dashboard's workflow status so the sidebar never
  // links to a stage the dashboard shows as locked.
  const workflowItem = (
    key: string,
    name: string,
    href: string,
    icon: SidebarItem['icon'],
  ): SidebarItem => {
    const stage = workflowStatus?.stages.find((item) => item.key === key);
    const locked = workflowLocked || Boolean(stage && !stage.available);
    return {
      name,
      href,
      icon,
      locked,
      lockedHint: workflowLocked ? gate.message : stage?.reason || undefined,
    };
  };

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
        workflowItem('panel_nomination', 'Panel Nomination', '/user/panel-nomination', Users),
        workflowItem('concept', 'Concept Defense', '/user/defense-application/concept', FileText),
        workflowItem('proposal', 'Proposal Defense', '/user/defense-application/proposal', FileCheck2),
        workflowItem('final', 'Final Defense', '/user/defense-application/final', Award),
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
