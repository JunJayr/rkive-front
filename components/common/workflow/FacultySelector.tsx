'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { FiCheck, FiChevronDown, FiSearch, FiX } from 'react-icons/fi';

import {
  useGetDepartmentsQuery,
  useGetFacultyQuery,
  type DepartmentRecord,
} from '@/redux/features/authApiSlice';
import {
  canonicalDepartmentKey,
  departmentsMatch,
  facultyDepartmentValue,
  groupFacultyByDepartment,
  prioritizeDepartmentGroup,
  type FacultyOptionLike,
} from './facultyGroups';

export type { FacultyOptionLike } from './facultyGroups';

interface FacultySelectorBaseProps {
  id?: string;
  'aria-label'?: string;
  /** Faculty options; fetched from the existing endpoint when omitted. */
  faculty?: FacultyOptionLike[];
  isLoading?: boolean;
  /** Current form department: prioritised, or enforced when restricted. */
  department?: string;
  restrictToDepartment?: boolean;
  disabled?: boolean;
  /** Faculty IDs that cannot be selected (for example already on a roster). */
  disabledIds?: Array<number | string>;
  placeholder?: string;
  searchPlaceholder?: string;
}

export interface FacultySelectorProps extends FacultySelectorBaseProps {
  value: string;
  onChange: (facultyId: string) => void;
}

export interface FacultyMultiSelectorProps extends FacultySelectorBaseProps {
  value: string[];
  onChange: (facultyIds: string[]) => void;
}

function useFacultyGroups(
  facultyProp?: FacultyOptionLike[],
  facultyLoading?: boolean,
) {
  const { data: fetchedFaculty = [], isLoading: facultyFetching } = useGetFacultyQuery();
  const { data: departments = [], isLoading: departmentsFetching } = useGetDepartmentsQuery();
  const faculty = useMemo<FacultyOptionLike[]>(
    () => (facultyProp ?? fetchedFaculty) as FacultyOptionLike[],
    [facultyProp, fetchedFaculty],
  );
  const departmentRecords = useMemo<DepartmentRecord[]>(
    () => departments as DepartmentRecord[],
    [departments],
  );
  const groups = useMemo(
    () => groupFacultyByDepartment(faculty, departmentRecords),
    [faculty, departmentRecords],
  );
  return {
    faculty,
    departments: departmentRecords,
    groups,
    isLoading: facultyLoading ?? (facultyFetching || departmentsFetching),
  };
}

function visibleGroups(
  groups: ReturnType<typeof groupFacultyByDepartment>,
  query: string,
  department: string | undefined,
  restrictToDepartment: boolean | undefined,
  departments: DepartmentRecord[],
) {
  const term = query.trim().toLowerCase();
  let result = groups;
  if (restrictToDepartment && department) {
    result = result.filter((group) => departmentsMatch(group.label, department, departments));
  } else if (department) {
    result = prioritizeDepartmentGroup(result, department, departments);
  }
  if (!term) return result;
  return result
    .map((group) => {
      if (group.label.toLowerCase().includes(term)) return group;
      return {
        ...group,
        faculty: group.faculty.filter(
          (member) =>
            member.name.toLowerCase().includes(term)
            || (member.title || '').toLowerCase().includes(term),
        ),
      };
    })
    .filter((group) => group.faculty.length > 0);
}

function FacultyRowLabel({ member }: { member: FacultyOptionLike }) {
  const department = facultyDepartmentValue(member);
  return (
    <span className="min-w-0">
      <span className="block truncate font-semibold text-ink">
        {member.name}
        {member.title ? <span className="ml-1 font-normal text-mutedSlate">({member.title})</span> : null}
      </span>
      {department ? <span className="block truncate text-xs text-mutedSlate">{department}</span> : null}
    </span>
  );
}

/**
 * Searchable, department-grouped single faculty selector.
 *
 * Submits the selected faculty database ID (never a name/department label).
 * Fetches faculty/departments from the existing endpoints unless the caller
 * supplies already-filtered options via ``faculty``.
 */
export function FacultySelector({
  id,
  'aria-label': ariaLabel,
  faculty: facultyProp,
  isLoading: facultyLoading,
  department,
  restrictToDepartment,
  disabled,
  disabledIds,
  placeholder = 'Select faculty member',
  searchPlaceholder = 'Search faculty by name…',
  value,
  onChange,
}: FacultySelectorProps) {
  const { faculty, departments, groups, isLoading } = useFacultyGroups(facultyProp, facultyLoading);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const disabledSet = useMemo(
    () => new Set((disabledIds || []).map(String)),
    [disabledIds],
  );
  const selected = faculty.find((member) => String(member.facultyID) === value);
  const shown = useMemo(
    () => visibleGroups(groups, query, department, restrictToDepartment, departments),
    [groups, query, department, restrictToDepartment, departments],
  );

  // A department change must not leave a stale adviser from another
  // department selected when selection is restricted to that department.
  useEffect(() => {
    if (!restrictToDepartment || !department || !value) return;
    const current = faculty.find((member) => String(member.facultyID) === value);
    if (current && !departmentsMatch(facultyDepartmentValue(current), department, departments)) {
      onChange('');
    }
  }, [restrictToDepartment, department, value, faculty, departments, onChange]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const choose = (facultyId: string) => {
    onChange(facultyId);
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        id={id}
        aria-label={ariaLabel}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="rk-input flex w-full items-center justify-between gap-2 text-left disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span className="min-w-0 flex-1 truncate">
          {selected ? (
            <>
              <span className="font-semibold text-ink">{selected.name}</span>
              {facultyDepartmentValue(selected) ? (
                <span className="text-mutedSlate"> — {facultyDepartmentValue(selected)}</span>
              ) : null}
            </>
          ) : (
            <span className="text-mutedSlate">{placeholder}</span>
          )}
        </span>
        <FiChevronDown size={16} aria-hidden className="shrink-0 text-mutedSlate" />
      </button>

      {open && !disabled ? (
        <div className="absolute left-0 top-full z-50 mt-1 max-h-80 w-full min-w-[16rem] overflow-y-auto rounded-xl border border-brandBorder bg-white p-2 shadow-rk-lg">
          <div className="relative mb-1">
            <FiSearch size={15} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mutedSlate" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={searchPlaceholder}
              aria-label="Search faculty by name"
              autoFocus
              className="rk-input !pl-9"
            />
          </div>

          {isLoading ? (
            <p className="px-2 py-6 text-center text-sm text-mutedSlate">Loading faculty…</p>
          ) : faculty.length === 0 ? (
            <p className="px-2 py-6 text-center text-sm text-mutedSlate">No faculty members are available yet.</p>
          ) : shown.length === 0 ? (
            <p className="px-2 py-6 text-center text-sm text-mutedSlate">
              No faculty members match “{query.trim()}”.
            </p>
          ) : (
            shown.map((group) => (
              <div key={group.key} className="py-1">
                <p className="flex flex-wrap items-center gap-1.5 px-2 pb-1 pt-2 text-[11px] font-bold uppercase tracking-[0.14em] text-mutedSlate">
                  {group.label}
                  {department && departmentsMatch(group.label, department, departments) ? (
                    <span className="rounded-full bg-brandNavy-50 px-1.5 py-px text-[9px] font-bold normal-case tracking-normal text-brandNavy">
                      Your department
                    </span>
                  ) : null}
                </p>
                {group.faculty.length === 0 ? (
                  <p className="px-2 py-1 text-xs text-mutedSlate">No faculty members assigned to this department yet.</p>
                ) : (
                  group.faculty.map((member) => {
                    const memberId = String(member.facultyID);
                    const isDisabled = disabledSet.has(memberId);
                    const isSelected = memberId === value;
                    return (
                      <button
                        key={member.facultyID}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        disabled={isDisabled}
                        onClick={() => choose(memberId)}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-sm transition hover:bg-brandSurface disabled:cursor-not-allowed disabled:opacity-45 ${
                          isSelected ? 'bg-brandNavy-50 font-semibold text-brandNavy' : 'text-ink'
                        }`}
                      >
                        <FacultyRowLabel member={member} />
                        {isSelected ? <FiCheck size={15} aria-hidden className="shrink-0" /> : null}
                      </button>
                    );
                  })
                )}
              </div>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Department-grouped multi-select variant for picking several panelists in
 * one field. Submits faculty database IDs; the grouped, searchable list and
 * department handling are shared with {@link FacultySelector}.
 */
export function FacultyMultiSelector({
  faculty: facultyProp,
  isLoading: facultyLoading,
  department,
  restrictToDepartment,
  disabled,
  disabledIds,
  searchPlaceholder = 'Search faculty by name…',
  value,
  onChange,
}: FacultyMultiSelectorProps) {
  const { faculty, departments, groups, isLoading } = useFacultyGroups(facultyProp, facultyLoading);
  const [query, setQuery] = useState('');

  const disabledSet = useMemo(
    () => new Set((disabledIds || []).map(String)),
    [disabledIds],
  );
  const selectedIds = useMemo(() => new Set(value.map(String)), [value]);
  const shown = useMemo(
    () => visibleGroups(groups, query, department, restrictToDepartment, departments),
    [groups, query, department, restrictToDepartment, departments],
  );

  const toggle = (facultyId: string) => {
    onChange(
      selectedIds.has(facultyId)
        ? value.filter((id) => String(id) !== facultyId)
        : [...value, facultyId],
    );
  };

  return (
    <div className="space-y-2">
      {value.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {value.map((facultyId) => {
            const member = faculty.find((item) => String(item.facultyID) === facultyId);
            return (
              <span
                key={facultyId}
                className="inline-flex items-center gap-1 rounded-full bg-brandNavy-50 py-1 pl-2.5 pr-1.5 text-xs font-semibold text-brandNavy ring-1 ring-brandBorder"
              >
                {member?.name || `Faculty #${facultyId}`}
                {!disabled ? (
                  <button
                    type="button"
                    aria-label={`Remove ${member?.name || 'faculty member'}`}
                    onClick={() => toggle(facultyId)}
                    className="rounded-full p-0.5 hover:bg-white"
                  >
                    <FiX size={12} aria-hidden />
                  </button>
                ) : null}
              </span>
            );
          })}
        </div>
      ) : null}
      <div className="relative">
        <FiSearch size={15} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mutedSlate" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={searchPlaceholder}
          aria-label="Search faculty by name"
          disabled={disabled}
          className="rk-input !pl-9 disabled:opacity-60"
        />
      </div>
      <div className="max-h-64 overflow-y-auto rounded-xl border border-brandBorder bg-white p-1.5">
        {isLoading ? (
          <p className="px-2 py-6 text-center text-sm text-mutedSlate">Loading faculty…</p>
        ) : faculty.length === 0 ? (
          <p className="px-2 py-6 text-center text-sm text-mutedSlate">No faculty members are available yet.</p>
        ) : shown.length === 0 ? (
          <p className="px-2 py-6 text-center text-sm text-mutedSlate">
            No faculty members match “{query.trim()}”.
          </p>
        ) : (
          shown.map((group) => (
            <div key={group.key} className="py-1">
              <p className="px-2 pb-1 pt-2 text-[11px] font-bold uppercase tracking-[0.14em] text-mutedSlate">
                {group.label}
              </p>
              {group.faculty.length === 0 ? (
                <p className="px-2 py-1 text-xs text-mutedSlate">No faculty members assigned to this department yet.</p>
              ) : (
                group.faculty.map((member) => {
                  const memberId = String(member.facultyID);
                  const isDisabled = disabledSet.has(memberId);
                  const isSelected = selectedIds.has(memberId);
                  return (
                    <label
                      key={member.facultyID}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-brandSurface ${
                        isDisabled ? 'cursor-not-allowed opacity-45' : ''
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        disabled={disabled || isDisabled}
                        onChange={() => toggle(memberId)}
                        className="h-4 w-4 shrink-0 accent-brandNavy"
                      />
                      <FacultyRowLabel member={member} />
                    </label>
                  );
                })
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default FacultySelector;

// Re-exported for callers that need canonical comparisons with the same rules.
export { canonicalDepartmentKey, departmentsMatch };
