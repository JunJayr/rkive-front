/**
 * Department grouping for faculty selection.
 *
 * Departments come from the existing Department records (via
 * ``useGetDepartmentsQuery``); faculty affiliations come from the Faculty
 * records (``department``, falling back to the linked account's
 * ``user_department``). Legacy program codes stored on older rows (for
 * example ``BSIT``) are mapped to their canonical Department record name
 * (``Information Technology``) so a faculty member appears under their
 * actual department without creating duplicate Department records.
 */

export interface FacultyOptionLike {
  facultyID: number;
  name: string;
  title?: string | null;
  department?: string | null;
  user_department?: string | null;
  user?: number | string | null;
}

export interface DepartmentLike {
  name: string;
  code?: string | null;
}

export interface FacultyDepartmentGroup {
  /** Normalised (canonical) department key. */
  key: string;
  /** Display label — the Department record name when matched. */
  label: string;
  department: DepartmentLike | null;
  faculty: FacultyOptionLike[];
}

/** Legacy program-code aliases, mirrored on the backend canonicalisation. */
export const LEGACY_DEPARTMENT_ALIASES: Record<string, string> = {
  cs: 'computer science',
  it: 'information technology',
  tcm: 'technology communication management',
  bsit: 'information technology',
  bscs: 'computer science',
  bsds: 'data science',
  ds: 'data science',
};

export const NO_DEPARTMENT_LABEL = 'No department assigned';

function normalizeKey(value?: string | null): string {
  return (value || '').trim().toLowerCase().replace(/[\s-]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function aliasKey(key: string): string {
  return LEGACY_DEPARTMENT_ALIASES[key] || key;
}

/**
 * Canonical comparison key for a department label: legacy codes resolve to
 * the canonical department name, and a Department record's code resolves to
 * its name when records are supplied.
 */
export function canonicalDepartmentKey(
  value?: string | null,
  departments: DepartmentLike[] = [],
): string {
  const key = aliasKey(normalizeKey(value));
  if (!key) return '';
  for (const department of departments) {
    const nameKey = aliasKey(normalizeKey(department.name));
    const codeKey = aliasKey(normalizeKey(department.code || ''));
    if (nameKey && (key === nameKey || (codeKey && key === codeKey))) {
      return nameKey;
    }
  }
  return key;
}

export function departmentsMatch(
  left?: string | null,
  right?: string | null,
  departments: DepartmentLike[] = [],
): boolean {
  const leftKey = canonicalDepartmentKey(left, departments);
  return Boolean(leftKey) && leftKey === canonicalDepartmentKey(right, departments);
}

/** Effective affiliation: the Faculty record department wins, then the linked account's. */
export function facultyDepartmentValue(faculty: FacultyOptionLike): string {
  return (faculty.department || '').trim() || (faculty.user_department || '').trim();
}

function byName(left: FacultyOptionLike, right: FacultyOptionLike): number {
  return left.name.localeCompare(right.name);
}

/**
 * Group faculty under their departments. Every Department record becomes a
 * group (even when empty, so empty departments are visible), followed by
 * any unmatched faculty affiliations, then unassigned faculty last.
 */
export function groupFacultyByDepartment(
  faculty: FacultyOptionLike[],
  departments: DepartmentLike[] = [],
): FacultyDepartmentGroup[] {
  const groups = new Map<string, FacultyDepartmentGroup>();

  const ensureGroup = (label: string, department: DepartmentLike | null): FacultyDepartmentGroup => {
    const key = canonicalDepartmentKey(label, departments) || normalizeKey(label);
    const existing = groups.get(key);
    if (existing) {
      if (!existing.department && department) existing.department = department;
      return existing;
    }
    const group: FacultyDepartmentGroup = { key, label, department, faculty: [] };
    groups.set(key, group);
    return group;
  };

  const departmentGroups: FacultyDepartmentGroup[] = [];
  const seenDepartments = new Set<string>();
  for (const department of departments) {
    const name = (department.name || '').trim();
    if (!name || seenDepartments.has(canonicalDepartmentKey(name, departments))) continue;
    seenDepartments.add(canonicalDepartmentKey(name, departments));
    departmentGroups.push(ensureGroup(name, department));
  }

  const extraGroups: FacultyDepartmentGroup[] = [];
  for (const member of faculty) {
    const raw = facultyDepartmentValue(member);
    if (!raw) {
      ensureGroup(NO_DEPARTMENT_LABEL, null).faculty.push(member);
      continue;
    }
    const key = canonicalDepartmentKey(raw, departments);
    const matched = departmentGroups.find((group) => group.key === key);
    if (matched) {
      matched.faculty.push(member);
      continue;
    }
    const existing = groups.get(key);
    if (existing) {
      existing.faculty.push(member);
    } else {
      const group = ensureGroup(raw, null);
      group.faculty.push(member);
      extraGroups.push(group);
    }
  }

  const all = [
    ...departmentGroups,
    ...extraGroups.filter((group) => group.label !== NO_DEPARTMENT_LABEL),
    ...groups.values().filter(
      (group) => group.label === NO_DEPARTMENT_LABEL && !departmentGroups.includes(group) && !extraGroups.includes(group),
    ),
  ];
  for (const group of all) group.faculty.sort(byName);
  return all;
}

/** Move the group matching ``priorityDepartment`` (if any) to the front. */
export function prioritizeDepartmentGroup<T extends { label: string }>(
  groups: T[],
  priorityDepartment?: string | null,
  departments: DepartmentLike[] = [],
): T[] {
  if (!priorityDepartment) return groups;
  const matching = groups.filter((group) => departmentsMatch(group.label, priorityDepartment, departments));
  if (!matching.length || matching.length === groups.length) return groups;
  return [...matching, ...groups.filter((group) => !matching.includes(group))];
}
