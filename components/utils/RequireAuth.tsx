
'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';

import { useAppSelector } from '@/redux/hooks';
import Spinner from '@/components/common/Spinner';

export type AllowedRole =
  | 'student'
  | 'panel'
  | 'department_head'
  | 'dean'
  | 'admin';

interface RequireAuthProps {
  children: ReactNode;
  allow?: AllowedRole[];
}

export default function RequireAuth({ children, allow }: RequireAuthProps) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  const auth = useAppSelector((state) => state.auth);
  const isAuthenticated = auth.isAuthenticated;

  const role: AllowedRole | null = useMemo(() => {
    // Canonical five-role resolution. The stored accountType (from the
    // backend /user-role/ payload) wins; legacy flags are only a fallback
    // and academic flags take precedence over generic staff/superuser flags
    // so a staff-flagged Department Head or Panel account is never
    // redirected into the Admin workspace. Legacy superuser accounts are
    // consolidated Admins.
    const stored = auth.accountType;
    if (
      stored === 'panel' || stored === 'department_head'
      || stored === 'dean' || stored === 'admin'
    ) {
      // Trust stored academic/admin roles over stale generic flags.
      return stored;
    }
    if (stored === 'student') {
      // 'student' is also the pre-login/default stored value, so it must
      // not override explicit role flags (e.g. a Panel account persisted
      // with accountType 'student'). Fall through to flag resolution
      // when any other role flag is set; a stored 'student' from a
      // pre-login default still requires authentication.
      const hasOtherRoleFlag = auth.isDepartmentHead || auth.isHeadDept
        || auth.isDean || auth.isPanel || auth.isFaculty
        || auth.isStaff || auth.isSuperuser;
      if (!hasOtherRoleFlag && (auth.isStudent || isAuthenticated)) return 'student';
    }
    if (auth.isDepartmentHead || auth.isHeadDept) return 'department_head';
    if (auth.isDean) return 'dean';
    if (auth.isPanel || auth.isFaculty) return 'panel';
    if (auth.isStaff || auth.isSuperuser) return 'admin';
    if (auth.isStudent || isAuthenticated) return 'student';
    return null;
  }, [
    auth.accountType, auth.isDepartmentHead, auth.isHeadDept, auth.isFaculty,
    auth.isPanel, auth.isStaff, auth.isStudent, auth.isSuperuser, auth.isDean, isAuthenticated,
  ]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || auth.isLoading) return;
    if (isAuthenticated === false) {
      router.replace('/auth/login');
      return;
    }
    if (isAuthenticated === true && allow && allow.length > 0 && role && !allow.includes(role)) {
      if (role === 'dean') router.replace('/dean');
      else if (role === 'admin') router.replace('/admin');
      else if (role === 'department_head') router.replace('/department-head');
      else if (role === 'panel') router.replace('/panel');
      else router.replace('/user');
    }
  }, [mounted, auth.isLoading, isAuthenticated, allow, role, router]);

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

  if (allow && allow.length > 0 && role && !allow.includes(role)) {
    return (
      <div role="status" className="flex min-h-screen items-center justify-center bg-[#F4F6FA]">
        <Spinner />
      </div>
    );
  }

  return <>{children}</>;
}
