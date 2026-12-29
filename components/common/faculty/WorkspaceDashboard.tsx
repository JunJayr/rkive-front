'use client';

import { useState } from 'react';
import { useAppSelector } from '@/redux/hooks';
import { FACULTY_ROLES, ROLE_LABELS, hasRole, type FacultyRole, type Role } from '@/constants/rbac';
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
  const [filter, setFilter] = useState<FacultyRole | 'all'>('all');
  const assigned = FACULTY_ROLES.filter(role => hasRole(roles, role));
  const active = filter !== 'all' && assigned.includes(filter) ? filter : 'all';
  const visible = assigned.filter(role => active === 'all' || role === active);
  const panelHome = assigned.includes('panel');
  const isPanel = visible.includes('panel');
  const isHead = visible.includes('department_head');
  const isDean = visible.includes('dean');

  return (
    <DashboardShell sidebar={<FacultySidebar />} notificationsHref={panelHome ? '/panel/notifications' : '/faculty/notifications'}
      dashboardHref={panelHome ? '/panel/dashboard' : '/faculty'} maxWidth="max-w-6xl">
      {assigned.length > 1 && (
        <div role="group" aria-label="Dashboard roles" className="mb-6 flex flex-wrap gap-2">
          {(['all', ...assigned] as const).map(role => (
            <button key={role} type="button" aria-pressed={active === role} onClick={() => setFilter(role)}
              className={`rounded-lg border border-brandBorder px-4 py-2 text-sm font-semibold ${active === role ? 'bg-brandNavy text-white' : 'bg-white text-brandNavy hover:bg-brandSurface'}`}>
              {role === 'all' ? 'All roles' : ROLE_LABELS[role]}
            </button>
          ))}
        </div>
      )}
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
