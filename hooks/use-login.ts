import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useAppDispatch } from '@/redux/hooks';
import { normalizeAccountType, useGetUserRoleMutation, type AccountType } from '@/redux/features/authApiSlice';
import { homeRouteForRoles, normalizeRoles } from '@/constants/rbac';
import { logout, setAuthLogin } from '@/redux/features/authSlice';
import { authMessage, authRequest } from '@/components/common/auth/request';
import { tabApiRoot } from '@/redux/services/tabSession';

export function useServerRole() {
  const [getRole] = useGetUserRoleMutation();
  const dispatch = useAppDispatch();
  return useCallback(async () => {
    const role = await getRole({}).unwrap();
    if (!role.is_active) throw new Error('Inactive session');
    const hasRolesField = Array.isArray(role.roles);
    const roles = hasRolesField
      ? normalizeRoles(role.roles)
      : normalizeRoles(role.role || role.account_type ? [role.role || role.account_type] : []);
    const rawAccountType = normalizeAccountType(role.role || role.account_type || roles[0]);
    const accountType = roles.length ? rawAccountType : (hasRolesField ? ('student' as AccountType) : rawAccountType);
    const admin = roles.includes('admin') || (!hasRolesField && accountType === 'admin');
    const head = roles.includes('department_head');
    const panel = roles.includes('panel');
    const dean = roles.includes('dean');
    // A multi-role payload with no active roles must stay role-less (no
    // fallback student workspace) so revoked/expired faculty land on /no-access.
    const student = roles.includes('student') || (!hasRolesField && accountType === 'student');
    dispatch(setAuthLogin({
      accountType: roles.includes('student') ? 'student' : roles.includes('admin') ? 'admin' : (roles[0] || accountType),
      roles: roles as AccountType[],
      permissions: role.permissions || [],
      isActive: true, isStaff: admin, isSuperuser: admin,
      isDean: dean, isHeadDept: head, isDepartmentHead: head,
      isFaculty: panel, isPanel: panel, isStudent: student,
      department: role.department || '', programScope: role.program_scope || [],
      canCreateAccounts: Boolean(role.can_create_accounts),
      canManageAccounts: Boolean(role.can_manage_accounts),
      canImportAccounts: Boolean(role.can_import_accounts),
      canAssignPanels: Boolean(role.can_assign_panels),
      canManageSettings: Boolean(role.can_manage_settings),
    }));
    return homeRouteForRoles(roles);
  }, [dispatch, getRole]);
}

export default function useLogin() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const loadRole = useServerRole();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  useEffect(() => {
    let active = true;
    function showLogin() {
      if (!active) return;
      if (sessionStorage.getItem('rkive-expired')) {
        sessionStorage.removeItem('rkive-expired');
        setError('Your session has expired. Sign in again to continue.');
      }
      setCheckingSession(false);
    }
    void tabApiRoot().then(async () => {
      if (!sessionStorage.getItem('authState')) return showLogin();
      const dashboard = await loadRole();
      if (active) router.replace(dashboard);
    }).catch(showLogin);
    return () => { active = false; };
  }, [loadRole, router]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setError('');
    setBusy(true);
    dispatch(logout());
    try {
      const result = await authRequest<{ registration?: boolean }>('jwt/create/', {
        email: String(form.get('email')).trim(), password: form.get('password'),
      });
      if (result.registration) {
        sessionStorage.setItem('rkive-status-start', String(Date.now()));
        router.replace('/auth/register/status');
        return;
      }
      const dashboard = await loadRole();
      sessionStorage.setItem('authState', String(Date.now()));
      router.replace(dashboard);
    } catch (err) {
      setError(authMessage(err));
      setBusy(false);
    }
  }
  return { error, busy, checkingSession, onSubmit };
}
