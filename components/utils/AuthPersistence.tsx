
'use client';

import { useEffect, useRef } from 'react';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

import {
  restoreAuth,
  finishInitialLoad,
} from '@/redux/features/authSlice';
import {
  normalizeAccountType,
  useGetUserProfileQuery,
} from '@/redux/features/authApiSlice';

export default function AuthPersistence() {
  const dispatch = useAppDispatch();
  const initialized = useRef(false);
  const auth = useAppSelector((state) => state.auth);
  const { data: serverProfile } = useGetUserProfileQuery(undefined, {
    skip: !auth.isAuthenticated || auth.isLoading,
  });

  // A restored localStorage session can belong to a previous account in
  // this browser. Revalidate the role against the server session so a
  // Department Head (for example) is never shown the student workspace
  // from stale student state — RequireAuth then routes by the real role.
  useEffect(() => {
    if (!serverProfile || !auth.isAuthenticated) return;
    const accountType = normalizeAccountType(serverProfile.role || serverProfile.account_type);
    if (accountType === auth.accountType) return;
    const isDepartmentHead = accountType === 'department_head'
      || (accountType !== 'admin' && Boolean(serverProfile.is_department_head));
    const isAdmin = accountType === 'admin'
      || Boolean(serverProfile.is_admin ?? serverProfile.is_research_admin)
      || Boolean(serverProfile.is_superuser);
    const isPanel = accountType === 'panel'
      || Boolean(serverProfile.is_panel ?? serverProfile.is_faculty);
    const isDean = accountType === 'dean'
      || (accountType !== 'admin' && Boolean(serverProfile.is_dean));
    dispatch(restoreAuth({
      isAuthenticated: true,
      isActive: serverProfile.is_active,
      isStaff: isAdmin,
      isSuperuser: isAdmin,
      isDean,
      isHeadDept: isDepartmentHead,
      isDepartmentHead,
      isFaculty: isPanel,
      isPanel,
      isStudent: accountType === 'student',
      accountType,
      department: serverProfile.department || '',
      programScope: serverProfile.program_scope || [],
      canCreateAccounts: Boolean(serverProfile.can_create_accounts),
      canManageAccounts: Boolean(serverProfile.can_manage_accounts),
      canImportAccounts: Boolean(serverProfile.can_import_accounts),
      canAssignPanels: Boolean(serverProfile.can_assign_panels),
      canManageSettings: Boolean(serverProfile.can_manage_settings),
    }));
  }, [serverProfile, auth.isAuthenticated, auth.accountType, dispatch]);

  useEffect(() => {
    try {
      const storedAuth = localStorage.getItem('authState');

      if (storedAuth) {
        dispatch(restoreAuth(JSON.parse(storedAuth)));
      } else {
        dispatch(finishInitialLoad());
      }
    } catch {
      localStorage.removeItem('authState');
      dispatch(finishInitialLoad());
    }

    initialized.current = true;
  }, [dispatch]);

  useEffect(() => {
    if (!initialized.current || auth.isLoading) {
      return;
    }

    if (auth.isAuthenticated) {
      localStorage.setItem('authState', JSON.stringify(auth));
    } else {
      localStorage.removeItem('authState');
    }
  }, [auth]);

  return null;
}
