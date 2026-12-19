export type Role =
  | 'student'
  | 'panel'
  | 'department_head'
  | 'dean'
  | 'admin';

export type FacultyRole = 'panel' | 'department_head' | 'dean';

export const FACULTY_ROLES: FacultyRole[] = ['panel', 'department_head', 'dean'];

export const ROLE_LABELS: Record<Role, string> = {
  student: 'Student',
  panel: 'Panel / Adviser',
  department_head: 'Department Head',
  dean: 'Dean',
  admin: 'Admin',
};

/** Mirrors users/rbac.py ROLE_PERMISSIONS. Explicit roles only: no inheritance. */
export const ROLE_PERMISSIONS: Record<Role, string[]> = {
  student: ['student.workspace'],
  panel: [
    'faculty.workspace',
    'panel.dashboard',
    'panel.students',
    'panel.assignments',
    'panel.schedules',
    'panel.reviews',
    'panel.evaluations',
  ],
  department_head: [
    'faculty.workspace',
    'department_head.dashboard',
    'department_head.registrations',
    'department_head.nominations',
    'department_head.applications',
    'department_head.panels',
    'department_head.schedules',
  ],
  dean: [
    'faculty.workspace',
    'dean.dashboard',
    'dean.applications',
    'dean.final_approve',
    'dean.schedules',
  ],
  admin: [
    'admin.workspace',
    'admin.accounts',
    'admin.faculty',
    'admin.departments',
    'admin.audit',
    'admin.settings',
    'admin.documents',
    'admin.manuscripts',
    'admin.forms',
  ],
};

export function normalizeRole(value?: string | null): Role | null {
  const v = (value || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (v === 'panel' || v === 'faculty' || v === 'panelist' || v === 'adviser' || v === 'panel_adviser') return 'panel';
  if (v === 'student' || v === 'user') return 'student';
  if (v === 'department_head' || v === 'headdept' || v === 'head_department') return 'department_head';
  if (v === 'dean') return 'dean';
  if (v === 'admin' || v === 'superadmin' || v === 'super_admin') return 'admin';
  return null;
}

export function normalizeRoles(values?: unknown): Role[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<Role>();
  const result: Role[] = [];
  values.forEach((item) => {
    const raw = typeof item === 'string' ? item : (item as { role?: string })?.role;
    const role = normalizeRole(raw);
    if (role && !seen.has(role)) {
      seen.add(role);
      result.push(role);
    }
  });
  return result;
}

export function isFacultyRole(role: Role | null | undefined): role is FacultyRole {
  return role === 'panel' || role === 'department_head' || role === 'dean';
}

export function hasRole(roles: Role[] | undefined, role: Role): boolean {
  return Array.isArray(roles) && roles.includes(role);
}

export function hasAnyRole(roles: Role[] | undefined, allowed: Role[]): boolean {
  return Array.isArray(roles) && allowed.some((role) => roles.includes(role));
}

export function hasPermission(roles: Role[] | undefined, permissions: string[] | undefined, permission: string): boolean {
  if (Array.isArray(permissions) && permissions.length > 0) return permissions.includes(permission);
  return (roles || []).some((role) => ROLE_PERMISSIONS[role]?.includes(permission));
}

export function permissionsForRoles(roles: Role[]): string[] {
  const perms = new Set<string>();
  roles.forEach((role) => ROLE_PERMISSIONS[role]?.forEach((p) => perms.add(p)));
  return Array.from(perms).sort();
}

export function homeRouteForRoles(roles: Role[]): string {
  if (roles.includes('admin')) return '/admin';
  if (roles.includes('student')) return '/user';
  if (roles.includes('panel')) return '/panel/dashboard';
  if (roles.some((role) => isFacultyRole(role))) return '/faculty';
  return '/no-access';
}
