'use client';

import { useMemo } from 'react';

import {
  useGetDepartmentsQuery,
  type DepartmentRecord,
} from '@/redux/features/authApiSlice';

export interface DepartmentOption {
  value: string;
  label: string;
  code?: string;
}

const NO_EXTRA_VALUES: string[] = [];

/**
 * Department choices come from the Superadmin-managed Department records.
 *
 * Older nominations, applications and accounts can still hold a legacy label
 * (for example an old program code such as ``BSIT``). Keeping the current value
 * as an option prevents a controlled select from silently rendering empty.
 * ``extraValues`` lets a filter list every legacy label already present in the
 * records it is filtering, so those records stay reachable.
 */
export default function useDepartmentOptions(
  current?: string | null,
  extraValues: string[] = NO_EXTRA_VALUES,
): DepartmentOption[] {
  const { data: departments = [] } = useGetDepartmentsQuery();

  return useMemo(() => {
    const options: DepartmentOption[] = (departments as DepartmentRecord[]).map((department) => ({
      value: department.name,
      label: department.name,
      code: department.code,
    }));

    const seen = new Set(options.map((option) => option.value.toLowerCase()));
    const fallbacks: DepartmentOption[] = [];
    for (const raw of [current, ...extraValues]) {
      const value = (raw || '').trim();
      if (!value || seen.has(value.toLowerCase())) continue;
      seen.add(value.toLowerCase());

      const legacy = options.find(
        (option) => !!option.code && option.code.toLowerCase() === value.toLowerCase(),
      );
      fallbacks.push(
        legacy
          ? { ...legacy, value, label: `${legacy.label} (${value})` }
          : { value, label: value },
      );
    }

    return fallbacks.length ? [...fallbacks, ...options] : options;
  }, [departments, current, extraValues]);
}
