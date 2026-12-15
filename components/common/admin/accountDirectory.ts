/**
 * Pure presentation helpers for the Admin account directory.
 *
 * Role resolution mirrors the backend canonical model (stored account type
 * wins; legacy flags only resolve default student records). Internal IDs
 * are used for API calls/selection only and are never returned here for
 * display.
 */

export type AccountDirectoryRole = 'student' | 'panel' | 'department_head' | 'dean' | 'admin';

export interface AccountDirectoryUserLike {
  userID?: string | number;
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
  account_type?: string | null;
  role?: string | null;
  is_superuser?: boolean | null;
  is_staff?: boolean | null;
  is_dean?: boolean | null;
  is_department_head?: boolean | null;
  is_headdept?: boolean | null;
  is_faculty?: boolean | null;
  is_student?: boolean | null;
  role_needs_review?: boolean | null;
  registration_status?: string | null;
  registration_legacy_exempt?: boolean | null;
}

export function resolveAccountRole(user: AccountDirectoryUserLike): AccountDirectoryRole {
  const raw = (user.role || user.account_type || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  const canonical: Record<string, AccountDirectoryRole> = {
    faculty: 'panel',
    panelist: 'panel',
    adviser: 'panel',
    panel_adviser: 'panel',
    panel: 'panel',
    user: 'student',
    student: 'student',
    headdept: 'department_head',
    head_department: 'department_head',
    department_head: 'department_head',
    dean: 'dean',
    admin: 'admin',
    superadmin: 'admin',
    super_admin: 'admin',
  };
  const mapped = canonical[raw];
  if (mapped && mapped !== 'student') return mapped;
  if (user.is_superuser) return 'admin';
  if (user.is_dean) return 'dean';
  if (user.is_staff) return 'admin';
  if (user.is_department_head || user.is_headdept) return 'department_head';
  if (user.is_faculty) return 'panel';
  return 'student';
}

export function accountDisplayName(user: AccountDirectoryUserLike): string {
  const name = `${user.first_name || ''} ${user.last_name || ''}`.trim();
  return name || user.email || 'Unnamed account';
}

/** Restrained, distinguishable role badge classes (RKIVE navy/gold identity). */
export const ROLE_BADGE_CLASSES: Record<AccountDirectoryRole, string> = {
  student: 'rk-badge--neutral',
  panel: 'rk-badge--gold',
  department_head: 'rk-badge--info',
  dean: 'bg-violet-50 text-violet-800 ring-violet-200',
  admin: 'bg-brandNavy text-white ring-brandNavy',
};

export type AccountReviewBadge = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | null;

export interface AccountReviewInfo {
  label: string;
  badge: AccountReviewBadge;
}

/**
 * Review column content. Account activation (is_active) is shown in the
 * Status column; this describes role/registration review state instead of
 * a generic "OK".
 */
export function accountReviewInfo(user: AccountDirectoryUserLike): AccountReviewInfo {
  if (user.role_needs_review) {
    return { label: 'Role review needed', badge: 'warning' };
  }
  if (resolveAccountRole(user) !== 'student') {
    return { label: '—', badge: null };
  }
  const status = (user.registration_status || 'draft').toLowerCase();
  if (user.registration_legacy_exempt || status === 'approved') {
    return { label: 'Registration approved', badge: 'success' };
  }
  if (status === 'submitted') {
    return { label: 'Registration pending', badge: 'info' };
  }
  if (status === 'rejected') {
    return { label: 'Registration rejected', badge: 'danger' };
  }
  if (status === 'revision_required') {
    return { label: 'Registration revision', badge: 'warning' };
  }
  return { label: 'Not registered', badge: 'neutral' };
}
