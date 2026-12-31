'use client';

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Search, SearchX, X } from 'lucide-react';
import { useGetDepartmentsQuery, useGetFacultyQuery } from '@/redux/features/authApiSlice';
import {
  departmentsMatch, facultyDepartmentValue, groupFacultyByDepartment, prioritizeDepartmentGroup,
  type FacultyOptionLike, type FacultyDepartmentGroup, type DepartmentLike,
} from './facultyGroups';

export { canonicalDepartmentKey, departmentsMatch, type FacultyOptionLike } from './facultyGroups';

interface FacultySelectorBaseProps {
  id?: string;
  'aria-label'?: string;
  faculty?: FacultyOptionLike[];
  departments?: DepartmentLike[];
  isLoading?: boolean;
  department?: string;
  restrictToDepartment?: boolean;
  disabled?: boolean;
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

function useFacultyGroups({ faculty: supplied, departments: suppliedDepartments, department, restrictToDepartment, isLoading }: FacultySelectorBaseProps) {
  const accounts = useGetFacultyQuery(undefined, { skip: supplied !== undefined });
  const records = useGetDepartmentsQuery(undefined, { skip: suppliedDepartments !== undefined });
  const faculty = useMemo<FacultyOptionLike[]>(() => supplied ?? accounts.data ?? [], [supplied, accounts.data]);
  const departments = useMemo(() => suppliedDepartments ?? records.data ?? [], [suppliedDepartments, records.data]);
  const groups = useMemo(() => {
    const all = groupFacultyByDepartment(faculty, departments);
    if (!department) return all;
    return restrictToDepartment
      ? all.filter(group => departmentsMatch(group.label, department, departments))
      : prioritizeDepartmentGroup(all, department, departments);
  }, [department, restrictToDepartment, departments, faculty]);
  return { faculty, departments, groups,
    loading: !!isLoading || accounts.isLoading || records.isLoading,
    failed: accounts.isError || records.isError,
    retry: () => {
      if (accounts.isError) void accounts.refetch();
      if (records.isError) void records.refetch();
    },
  };
}

type Options = {
  selected: Set<string>;
  blocked: Set<string>;
  disabled?: boolean;
  choose: (id: string) => void;
};

function DepartmentOptions({ group, searching, selected, blocked, disabled, choose }: Options & {
  group: FacultyDepartmentGroup; searching: boolean;
}) {
  const [expanded, setExpanded] = useState(searching);
  const [limit, setLimit] = useState(10);
  const listId = useId();
  const available = group.faculty.filter(member => !blocked.has(String(member.facultyID))).length;
  return <div className="border-b border-brandBorder/60 last:border-0">
    <button type="button" disabled={disabled} aria-expanded={expanded} aria-controls={listId}
      className="flex w-full items-center gap-2 rounded-lg px-2 py-3 text-left text-[13px] font-semibold text-brandNavy hover:bg-brandSurface aria-expanded:bg-blue-50"
      onClick={() => setExpanded(!expanded)}>
      <ChevronRight size={16} aria-hidden className={`shrink-0 transition-transform ${expanded ? 'rotate-90' : ''}`} />
      <span className="min-w-0 flex-1 break-words">{group.label}</span>
      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs tabular-nums">{available}<span className="sr-only"> available</span></span>
    </button>
    <div id={listId} hidden={!expanded}>
      {expanded && <>
        {!group.faculty.length && <p className="p-3 text-xs text-mutedSlate">No faculty listed.</p>}
        {group.faculty.slice(0, limit).map(member => {
          const id = String(member.facultyID);
          const active = selected.has(id);
          return <button type="button" key={id} aria-pressed={active} disabled={disabled || blocked.has(id)}
            className="flex w-full items-center justify-between gap-2 rounded-lg py-2.5 pl-8 pr-3 text-left text-sm text-ink enabled:hover:bg-blue-50 disabled:cursor-not-allowed disabled:text-mutedSlate aria-pressed:bg-teal-50 aria-pressed:font-semibold aria-pressed:text-teal-800"
            onClick={() => choose(id)}>
            <span className="min-w-0 break-words">{member.name}{member.title && ` (${member.title})`}</span>
            {active ? <Check size={16} className="shrink-0" aria-hidden /> : blocked.has(id) && <span className="text-xs">Unavailable</span>}
          </button>;
        })}
        {group.faculty.length > limit && <button type="button" disabled={disabled} onClick={() => setLimit(limit + 10)}
          className="w-full rounded-lg py-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-50">
          Show more ({group.faculty.length - limit} remaining)
        </button>}
      </>}
    </div>
  </div>;
}

function FacultyOptions({ data, props, selected, choose }: {
  data: ReturnType<typeof useFacultyGroups>; props: FacultySelectorBaseProps;
  selected: string[]; choose: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const term = query.trim().toLowerCase();
  const blocked = new Set(props.disabledIds?.map(String));
  const chosen = new Set(selected);
  const visible = !term ? data.groups : data.groups.map(group => group.label.toLowerCase().includes(term)
    ? group : { ...group, faculty: group.faculty.filter(member =>
      `${member.name} ${member.title || ''}`.toLowerCase().includes(term)) }
  ).filter(group => group.faculty.length);
  return <>
    <div className="relative shrink-0 border-b border-brandBorder p-2">
      <Search size={16} aria-hidden className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-mutedSlate" />
      <input type="search" disabled={props.disabled} value={query}
        onChange={event => setQuery(event.target.value)}
        onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }}
        placeholder={props.searchPlaceholder || 'Search faculty by name…'} aria-label="Search faculty by name"
        className="rk-input !pl-9" />
    </div>
    <div key={term} className="rk-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5">
      {data.loading ? <div role="status" aria-label="Loading faculty" className="space-y-2 p-2">
        {[1, 2, 3].map(i => <div key={i} className="rk-skeleton h-10" />)}
      </div> : data.failed ? <button type="button" className="rk-link p-3" onClick={data.retry}>Could not load faculty. Retry</button>
        : !visible.length || !data.faculty.length ? <div role="status" className="p-5 text-center text-sm text-mutedSlate">
          <SearchX aria-hidden size={22} className="mx-auto mb-2" />
          {term ? 'No matching faculty. Try another name.' : 'No faculty available.'}
        </div> : visible.map(group => <DepartmentOptions key={group.key} group={group} searching={!!term}
          blocked={blocked} selected={chosen} disabled={props.disabled} choose={choose} />)}
    </div>
  </>;
}

export function FacultySelector(props: FacultySelectorProps) {
  const { value, onChange, disabled, department, restrictToDepartment } = props;
  const data = useFacultyGroups(props);
  const selected = data.faculty.find(member => String(member.facultyID) === value);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const popupId = useId();

  useEffect(() => {
    if (!data.loading && !data.failed && restrictToDepartment && department && selected
        && !departmentsMatch(facultyDepartmentValue(selected), department, data.departments)) onChange('');
  }, [data.loading, data.failed, data.departments, restrictToDepartment, department, selected, onChange]);

  // A top-layer popover remains inside the owning dialog's focus scope and
  // escapes the scroll container around the roster form.
  useLayoutEffect(() => {
    const button = trigger.current;
    const menu = popup.current;
    if (!open || !button || !menu) return;
    if (disabled) { setOpen(false); return; }
    const position = () => {
      const rect = button.getBoundingClientRect();
      const viewport = window.visualViewport;
      const top = viewport?.offsetTop ?? 0;
      const bottom = top + (viewport?.height ?? window.innerHeight);
      const below = bottom - rect.bottom - 14;
      const above = rect.top - top - 14;
      const up = below < 320 && above > below;
      const width = Math.min(Math.max(rect.width, 340), window.innerWidth - 16);
      Object.assign(menu.style, {
        width: `${width}px`, left: `${Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))}px`,
        maxHeight: `${Math.min(384, Math.max(0, up ? above : below))}px`,
        top: up ? 'auto' : `${rect.bottom + 6}px`,
        bottom: up ? `${window.innerHeight - rect.top + 6}px` : 'auto',
      });
    };
    position();
    menu.showPopover?.();
    menu.querySelector('input')?.focus({ preventScroll: true });
    const outside = (event: Event) => {
      if (!menu.contains(event.target as Node) && !button.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      button.focus();
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape, true);
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    window.visualViewport?.addEventListener('resize', position);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape, true);
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
      window.visualViewport?.removeEventListener('resize', position);
      if (menu.hidePopover && menu.matches(':popover-open')) menu.hidePopover();
    };
  }, [open, disabled]);

  return <div>
    <button ref={trigger} type="button" id={props.id} aria-label={props['aria-label']} disabled={disabled}
      aria-expanded={open} aria-controls={open ? popupId : undefined} aria-haspopup="dialog"
      onClick={() => setOpen(!open)}
      className="rk-input flex w-full items-center justify-between gap-2 text-left aria-expanded:border-brandNavy aria-expanded:ring-2 aria-expanded:ring-brandNavy/15 disabled:cursor-not-allowed">
      <span className="min-w-0 flex-1 truncate text-mutedSlate">{selected ?
        <><strong className="font-semibold text-ink">{selected.name}</strong>
          {facultyDepartmentValue(selected) && ` — ${facultyDepartmentValue(selected)}`}</>
        : props.placeholder || 'Select faculty member'}</span>
      <ChevronDown size={16} aria-hidden className={`shrink-0 text-mutedSlate transition-transform ${open ? 'rotate-180' : ''}`} />
    </button>
    {open && <div id={popupId} ref={popup} role="dialog" aria-label="Choose faculty" popover="manual"
      className="fixed inset-auto z-[100] m-0 flex flex-col overflow-hidden rounded-xl border border-brandBorder bg-white p-0 shadow-xl">
      <FacultyOptions data={data} props={props} selected={[value]} choose={id => {
        onChange(id);
        setOpen(false);
        trigger.current?.focus({ preventScroll: true });
      }} />
    </div>}
  </div>;
}

export function FacultyMultiSelector(props: FacultyMultiSelectorProps) {
  const { value, onChange, disabled } = props;
  const data = useFacultyGroups(props);
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter(item => item !== id) : [...value, id]);
  return <div className="space-y-2">
    {!!value.length && <div className="flex flex-wrap gap-1.5">
      {value.map(id => {
        const name = data.faculty.find(member => String(member.facultyID) === id)?.name || `Faculty #${id}`;
        return <span key={id} className="inline-flex items-center gap-1 rounded-full bg-brandNavy-50 px-2 py-1 text-xs font-semibold text-brandNavy">
          {name}
          {!disabled && <button type="button" aria-label={`Remove ${name}`} onClick={() => toggle(id)}><X size={14} aria-hidden /></button>}
        </span>;
      })}
    </div>}
    <div className="flex max-h-80 flex-col overflow-hidden rounded-xl border border-brandBorder bg-white">
      <FacultyOptions data={data} props={props} selected={value} choose={toggle} />
    </div>
  </div>;
}

export default FacultySelector;
