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
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', onRestore);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', onRestore);
    };
  }, [dispatch, loadRole]);
  return null;
}
