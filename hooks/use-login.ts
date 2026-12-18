import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useAppDispatch } from '@/redux/hooks';
import { normalizeAccountType, useGetUserRoleMutation } from '@/redux/features/authApiSlice';
import { logout, setAuthLogin } from '@/redux/features/authSlice';
import { authMessage, authRequest } from '@/components/common/auth/request';

const dashboards = {
  student: '/user', admin: '/admin', dean: '/dean', department_head: '/department-head', panel: '/panel',
};

export function useServerRole() {
  const [getRole] = useGetUserRoleMutation();
  const dispatch = useAppDispatch();
  return useCallback(async () => {
    const role = await getRole({}).unwrap();
    if (!role.is_active) throw new Error('Inactive session');
    const accountType = normalizeAccountType(role.role || role.account_type);
    const admin = accountType === 'admin';
    const head = accountType === 'department_head';
    const panel = accountType === 'panel';
    dispatch(setAuthLogin({
      accountType, isActive: true, isStaff: admin, isSuperuser: admin,
      isDean: accountType === 'dean', isHeadDept: head, isDepartmentHead: head,
      isFaculty: panel, isPanel: panel, isStudent: accountType === 'student',
      department: role.department || '', programScope: role.program_scope || [],
      canCreateAccounts: Boolean(role.can_create_accounts),
      canManageAccounts: Boolean(role.can_manage_accounts),
      canImportAccounts: Boolean(role.can_import_accounts),
      canAssignPanels: Boolean(role.can_assign_panels),
      canManageSettings: Boolean(role.can_manage_settings),
    }));
    return dashboards[accountType];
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
    if (localStorage.getItem('authState')) {
      loadRole().then(dashboard => {
        if (active) router.replace(dashboard);
      }, showLogin);
    } else {
      showLogin();
    }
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
        localStorage.setItem('rkive-status-start', String(Date.now()));
        router.replace('/auth/register/status');
        return;
      }
      const dashboard = await loadRole();
      localStorage.setItem('authState', String(Date.now()));
      router.replace(dashboard);
    } catch (err) {
      setError(authMessage(err));
      setBusy(false);
    }
  }
  return { error, busy, checkingSession, onSubmit };
}
