'use client';

import { useMemo } from 'react';
import {
  useGetStudentRegistrationQuery,
  useGetUserProfileQuery,
  type Proponent,
  type StudentProponentRecord,
} from '@/redux/features/authApiSlice';

export interface RegisteredStudentInfo {
  leadResearcher: string;
  email: string;
  department: string;
  proponents: Proponent[];
  registration: ReturnType<typeof useGetStudentRegistrationQuery>['data'];
  isLoading: boolean;
}

function fullName(first?: string | null, last?: string | null): string {
  return `${first ?? ''} ${last ?? ''}`.trim();
}

function normalizeProponents(records?: StudentProponentRecord[] | null): Proponent[] {
  if (!Array.isArray(records)) return [];
  return records
    .map((item) => ({
      name: String(item?.name ?? '').trim(),
      email: String(item?.email ?? '').trim(),
    }))
    .filter((item) => item.name || item.email);
}

/**
 * Single source of registered student information for workflow forms.
 * Reads the authenticated profile and the student's academic registration so
 * Panel Nomination / Concept / Proposal / Final forms can prefill consistently.
 * Returns only real stored values (never fabricated placeholders).
 */
export function useRegisteredStudentInfo(): RegisteredStudentInfo {
  const { data: profile, isLoading: profileLoading } = useGetUserProfileQuery();
  const { data: registration, isLoading: registrationLoading } = useGetStudentRegistrationQuery();

  return useMemo(() => {
    const leadResearcher =
      fullName(registration?.first_name, registration?.last_name) ||
      fullName(profile?.first_name, profile?.last_name) ||
      '';

    const department =
      (registration?.department || '').trim() ||
      (typeof profile?.department === 'string' ? profile.department.trim() : '');

    const proponents = normalizeProponents(registration?.proponents);

    return {
      leadResearcher,
      email: (registration?.email || profile?.email || '').trim(),
      department,
      proponents,
      registration,
      isLoading: profileLoading || registrationLoading,
    };
  }, [profile, registration, profileLoading, registrationLoading]);
}
