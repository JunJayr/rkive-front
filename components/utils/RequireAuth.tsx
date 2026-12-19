'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';

import { useAppSelector } from '@/redux/hooks';
import Spinner from '@/components/common/Spinner';
import { hasAnyRole, homeRouteForRoles, normalizeRoles, type Role } from '@/constants/rbac';

export type AllowedRole = Role;

interface RequireAuthProps {
  children: ReactNode;
  /** Any explicitly assigned role in this list grants access. */
  allow?: AllowedRole[];
}

export default function RequireAuth({ children, allow }: RequireAuthProps) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  const auth = useAppSelector((state) => state.auth);
  const isAuthenticated = auth.isAuthenticated;

  const roles: Role[] = useMemo(() => {
    if (auth.rolesLoaded) return normalizeRoles(auth.roles);
    // Legacy fallback for persisted pre-multi-role session state.
    const fallback: Role[] = [];
    if (auth.accountType === 'panel' || auth.isPanel || auth.isFaculty) fallback.push('panel');
    if (auth.accountType === 'department_head' || auth.isDepartmentHead || auth.isHeadDept) fallback.push('department_head');
    if (auth.accountType === 'dean' || auth.isDean) fallback.push('dean');
    if (auth.accountType === 'admin' || auth.isStaff || auth.isSuperuser) fallback.push('admin');
    if (auth.isStudent || auth.accountType === 'student') fallback.push('student');
    return Array.from(new Set(fallback));
  }, [
    auth.rolesLoaded, auth.roles, auth.accountType, auth.isDepartmentHead,
    auth.isHeadDept, auth.isFaculty, auth.isPanel, auth.isStaff,
    auth.isStudent, auth.isSuperuser, auth.isDean,
  ]);

  const allowed = !allow || allow.length === 0 || hasAnyRole(roles, allow);
  const home = homeRouteForRoles(roles);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || auth.isLoading) return;
    if (isAuthenticated === false) {
      router.replace('/auth/login');
      return;
    }
    if (isAuthenticated === true && !allowed) {
      if (roles.length === 0) router.replace('/no-access');
      else if (home !== window.location.pathname) router.replace(home);
    }
  }, [mounted, auth.isLoading, isAuthenticated, allowed, roles.length, home, router]);

  if (!mounted || auth.isLoading || isAuthenticated !== true) {
    return (
      <div
        role="status"
        aria-label="Checking authentication"
        className="flex min-h-screen items-center justify-center bg-[#F4F6FA]"
      >
        <Spinner />
      </div>
    );
  }

  if (!allowed) {
    return (
      <div role="status" className="flex min-h-screen items-center justify-center bg-[#F4F6FA]">
        <Spinner />
      </div>
    );
  }

  return <>{children}</>;
}
