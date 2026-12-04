// Canonical department choices used by account management and student forms.
// Keep this list in sync with the Superadmin account page.
export type DepartmentName = 'BSIT' | 'BSCS' | 'BSDS' | 'TCM';

export const DEPARTMENTS: readonly string[] = ['BSIT', 'BSCS', 'BSDS', 'TCM'];

export function isDepartmentName(value: string | null | undefined): value is DepartmentName {
  return !!value && DEPARTMENTS.includes(value);
}
