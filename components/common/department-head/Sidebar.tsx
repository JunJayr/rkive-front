'use client';

import {
  CalendarDays,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  ShieldCheck,
  Users,
} from 'lucide-react';

import AppSidebar from '@/components/common/workflow/AppSidebar';
import { useAppSelector } from '@/redux/hooks';

/** Department Head sidebar — configuration over the shared AppSidebar. */
export default function DepartmentHeadSidebar() {
  const department = useAppSelector((state) => state.auth.department);

  return (
    <AppSidebar
      workspaceLabel="Department Head"
      homeHref="/department-head"
      navLabel="Department Head navigation"
      footerNote={
        department ? (
          <>
            <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-blue-200/60">
              Your department
            </span>
            <span className="mt-0.5 block font-semibold text-white">{department}</span>
          </>
        ) : (
          'Approvals here are scoped to your department.'
        )
      }
      sections={[
        {
          label: 'Department administration',
          items: [
            { name: 'Overview', href: '/department-head', icon: LayoutDashboard, exact: true },
            { name: 'Student Registrations', href: '/department-head#student-registrations', icon: GraduationCap },
            { name: 'Panel Registrations', href: '/department-head#panel-registrations', icon: ShieldCheck },
            { name: 'New Panel Registrations', href: '/department-head#pending-panel-registrations', icon: ShieldCheck },
            { name: 'Nominations', href: '/department-head#nominations', icon: Users },
            { name: 'Defense Applications', href: '/department-head#applications', icon: ClipboardList },
          ],
        },
        {
          label: 'Scheduling',
          items: [
            { name: 'Schedule Calendar', href: '/department-head#schedule-calendar', icon: CalendarDays },
            { name: 'Schedule Management', href: '/department-head#schedules', icon: CalendarDays },
          ],
        },
      ]}
    />
  );
}
