'use client';

import { useEffect } from 'react';
import { useServerRole } from '@/hooks/use-login';
import { finishInitialLoad } from '@/redux/features/authSlice';
import { useAppDispatch } from '@/redux/hooks';

export default function AuthPersistence() {
  const dispatch = useAppDispatch();
  const loadRole = useServerRole();
  useEffect(() => {
    // Only a session marker is persisted. Always get permissions from Django.
    localStorage.removeItem('rkive-pending-registration');
    localStorage.removeItem('token');
    if (localStorage.getItem('authState') && !/^\/(auth|password-reset|activation)(\/|$)/.test(location.pathname)) {
      loadRole().catch(() => dispatch(finishInitialLoad()));
    } else {
      dispatch(finishInitialLoad());
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'authState') location.replace('/auth/login');
    };
    const onRestore = (event: PageTransitionEvent) => {
      if (event.persisted) location.reload();
    };
    // Refresh active-session roles/permissions without requiring logout so
    // role grants, revocations and expirations update the UI immediately.
    const refreshRoles = () => {
      if (!localStorage.getItem('authState')) return;
      if (/^\/(auth|password-reset|activation)(\/|$)/.test(location.pathname)) return;
      loadRole().catch(() => {});
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshRoles();
    };
    const interval = window.setInterval(refreshRoles, 15000);
    window.addEventListener('focus', refreshRoles);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', onRestore);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshRoles);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', onRestore);
    };
  }, [dispatch, loadRole]);
  return null;
}
