'use client';

import { useAppSelector } from '@/redux/hooks';
import { hasRole, type Role } from '@/constants/rbac';
import FacultySidebar from '@/components/common/faculty/FacultySidebar';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import { PanelDashboardContent } from '@/components/common/faculty/dashboards/PanelDashboardContent';
import { DepartmentHeadContent } from '@/components/common/faculty/dashboards/DepartmentHeadContent';
import { DeanDashboardContent } from '@/components/common/faculty/dashboards/DeanDashboardContent';

/**
 * Unified faculty workspace. The existing Panel / Adviser, Department Head
 * and Dean dashboards are composed here using the same components and
 * styling; each section appears only when that role is explicitly assigned.
 */
export default function WorkspaceDashboard() {
  const roles = (useAppSelector((state) => state.auth.roles) || []) as Role[];
  const isPanel = hasRole(roles, 'panel');
  const isHead = hasRole(roles, 'department_head');
  const isDean = hasRole(roles, 'dean');

  return (
    <DashboardShell sidebar={<FacultySidebar />} notificationsHref={isPanel ? '/panel/notifications' : '/faculty/notifications'}
      dashboardHref={isPanel ? '/panel/dashboard' : '/faculty'} maxWidth="max-w-6xl">
      {isPanel ? (
        <section id="panel-workspace" aria-label="Panel and Adviser workspace">
          <PanelDashboardContent />
        </section>
      ) : null}

      {isHead ? (
        <section
          id="department-head-workspace"
          aria-label="Department Head administration"
          className={isPanel ? 'mt-12 border-t border-brandBorder pt-10' : undefined}
        >
          <DepartmentHeadContent />
        </section>
      ) : null}

      {isDean ? (
        <section
          id="dean-workspace"
          aria-label="Dean final approval"
          className={isPanel || isHead ? 'mt-12 border-t border-brandBorder pt-10' : undefined}
        >
          <DeanDashboardContent />
        </section>
      ) : null}
    </DashboardShell>
  );
}
