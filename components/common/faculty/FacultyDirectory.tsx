'use client';

import { useState } from 'react';
import { GroupDetails } from './GroupDetails';
import { ArrowRight, Award, GraduationCap, Search, Users, UsersRound } from 'lucide-react';
import {
  useGetDirectoryGroupQuery, useGetFacultyWorkloadQuery, useGetPanelStudentsQuery, type FacultyWorkload,
} from '@/redux/features/authApiSlice';
import { Notice, RouteSkeleton } from '../Feedback';
import Drawer from '../workflow/Drawer';
import { openRecord, RecordDetails } from '../workflow/RecordDetails';
import { orderedFaculty, workloadTotal } from './workspaceData';

const roles = [
  { key: 'adviser', label: 'Adviser', heading: 'Advising groups', icon: GraduationCap, color: 'bg-blue-50 text-blue-700' },
  { key: 'chair', label: 'Panel Chair', heading: 'Panel chair', icon: Award, color: 'bg-amber-50 text-amber-800' },
  { key: 'member', label: 'Panel Member', heading: 'Panel member', icon: UsersRound, color: 'bg-violet-50 text-violet-700' },
] as const;
type Role = typeof roles[number]['key'] | '';
const heading = 'text-xs font-semibold uppercase tracking-wider text-slate-600';
const refresh = { pollingInterval: 60000, refetchOnMountOrArgChange: true };
const groupCount = (n: number) => `${n} ${n === 1 ? 'group' : 'groups'}`;

function Pages({ current, total, change }: { current: number; total: number; change: (page: number) => void }) {
  if (total < 2) return null;
  return <div className="flex flex-wrap items-center justify-end gap-3 text-sm">
    <button className="rk-btn-secondary rk-btn-sm" disabled={current <= 1} onClick={() => change(current - 1)}>Previous</button>
    <span aria-live="polite">{current} of {total}</span>
    <button className="rk-btn-secondary rk-btn-sm" disabled={current >= total} onClick={() => change(current + 1)}>Next</button>
  </div>;
}

export function Workload({ person, close }: { person: FacultyWorkload; close: () => void }) {
  const [role, setRole] = useState<Role>('');
  const [page, setPage] = useState(1);
  const { currentData, data, isError, refetch } = useGetPanelStudentsQuery({
    facultyId: String(person.id), tab: 'active', role, page, page_size: 20,
  }, refresh);
  const profile = data?.faculty ?? person;
  const total = workloadTotal(profile);
  const share = total ? Math.round(100 * profile.adviser / total) : 0;
  const [groupId, setGroupId] = useState<string>();
  const group = useGetDirectoryGroupQuery({ facultyId: String(person.id), id: groupId ?? '' }, {
    skip: !groupId, refetchOnMountOrArgChange: true,
  });
  const names = profile.name.replace(/^(Dr|Prof|Mr|Mrs|Ms)\.?\s+/i, '').trim().split(/\s+/);
  const initials = (names[0][0] + (names.length > 1 ? names[names.length - 1][0] : '')).toUpperCase();
  const tabs = [
    { key: '', label: 'All Assignments', count: total } as const,
    ...roles.map(({ key, label }) => ({ key, label, count: profile[key] })),
  ];
  return (
    <Drawer title="Faculty Workload & Assignments" subtitle={profile.department || 'Faculty Directory'} close={close}>
      {isError ? <Notice tone="error" title="Could not load faculty assignments." onRetry={refetch} /> : <>
        <section className="flex flex-wrap items-start gap-3 rounded-xl border border-brandBorder p-4">
          <span className="grid size-12 place-items-center rounded-full bg-brandNavy font-bold text-white" aria-hidden>{initials}</span>
          <div className="min-w-0 flex-[1_1_12rem]">
            <h3 className="font-semibold text-brandNavy">{profile.name}</h3>
            <p className="mt-1 text-sm text-mutedSlate">{[profile.title, profile.department].filter(Boolean).join(' · ')}</p>
            {profile.email && <a className="text-sm text-mutedSlate hover:underline" href={`mailto:${profile.email}`}>{profile.email}</a>}
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
            <span className="size-1.5 rounded-full bg-emerald-600" /> Active Faculty
          </span>
        </section>
        <section aria-label="Active workload" className="grid grid-cols-3 gap-2 text-brandNavy">
          {[
            ['Total groups', total], ['As adviser', profile.adviser], ['As panelist', profile.chair + profile.member],
          ].map(([label, count], index) => (
            <div key={label} className="rounded-xl border border-brandBorder bg-brandSurface/70 p-2 sm:p-4">
              <h3 className="text-[10px] font-semibold uppercase tracking-wide text-slate-600 sm:text-xs">{label}</h3>
              <p className="mt-2 text-sm font-semibold sm:text-base">{groupCount(Number(count))}</p>
              {index === 1 && total > 0 && <>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200" aria-hidden>
                  <div className="h-full rounded-full bg-brandGold" style={{ width: `${share}%` }} />
                </div>
                <p className="mt-1 text-xs text-mutedSlate">{share}% of active groups</p>
              </>}
              {index === 2 && <p className="mt-1 text-xs text-mutedSlate">{profile.chair} chair · {profile.member} member</p>}
            </div>
          ))}
        </section>
        <div role="group" aria-label="Filter by assignment role" className="flex flex-wrap gap-2">
          {tabs.map(tab => <button key={tab.key} aria-pressed={role === tab.key}
            onClick={() => { setRole(tab.key); setPage(1); }}
            className={`rounded-full px-3 py-2 text-xs font-semibold ${role === tab.key ? 'bg-brandNavy text-white' : 'bg-brandSurface text-brandNavy hover:bg-slate-200'}`}>
            {tab.label} ({tab.count})
          </button>)}
        </div>
        {!currentData ? <div className="rk-skeleton h-32" role="status" aria-label="Loading assignments" />
          : !currentData.results.length ? <p role="status" className="rounded-xl bg-brandSurface p-5 text-center text-sm text-mutedSlate">
            {role ? 'No active groups in this role.' : 'No active assignments.'}
          </p> : roles.map(({ key, label, heading: title }) => {
            const groups = currentData.results.filter(group => group.my_role_label === label);
            if (!groups.length) return null;
            return <section key={key} className="space-y-2">
              <h3 className={heading}>{title} ({profile[key]})</h3>
              {groups.map(group => <article key={group.id} className="rounded-xl border border-brandBorder p-4 hover:border-brandNavy/30">
                <h4 className="text-sm font-semibold text-brandNavy">{group.lead_researcher || group.student.name || 'Research group'}</h4>
                <p className="mt-1 text-sm text-slate-600">{group.research_title || 'Research title pending'}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-brandNavy">{group.stage_label}</span>
                  <button onClick={() => setGroupId(String(group.id))} className="inline-flex items-center gap-1 text-sm font-semibold text-brandNavy hover:underline">
                    View Group <ArrowRight size={14} aria-hidden />
                  </button>
                </div>
              </article>)}
            </section>;
          })}
        {currentData && <Pages current={currentData.page} total={currentData.total_pages} change={setPage} />}
      </>}
      {groupId && <Drawer title="Research Group Details" subtitle={profile.department || 'Faculty Directory'} close={() => setGroupId(undefined)}>
        <button className="inline-flex items-center gap-2 text-sm font-semibold text-brandNavy hover:underline" onClick={() => setGroupId(undefined)}>
          <ArrowRight className="rotate-180" size={15} aria-hidden /> Back to assignments
        </button>
        {group.isError ? <Notice tone="error" title="Could not load this group." onRetry={group.refetch} />
          : group.currentData ? <GroupDetails {...group.currentData} />
          : <RouteSkeleton compact label="Loading group details" />}
      </Drawer>}
    </Drawer>
  );
}

export default function FacultyDirectory({ dean }: { dean: boolean }) {
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [sort, setSort] = useState('Workload');
  const [role, setRole] = useState<Role>('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<number>();
  const { currentData: faculty = [], isLoading, isError, refetch } = useGetFacultyWorkloadQuery(undefined, refresh);
  if (isLoading) return <RouteSkeleton compact cards={4} label="Loading faculty directory" />;
  if (isError) return <Notice title="Could not load the faculty directory." tone="error" onRetry={refetch} />;
  const needle = search.trim().toLowerCase();
  const people = faculty.filter(f => (!department || f.department === department)
    && `${f.name} ${f.department}`.toLowerCase().includes(needle));
  const matches = people.filter(f => !role || f[role] > 0);
  const sorted = sort === 'Workload' ? orderedFaculty(matches) : matches.sort((a, b) => a.name.localeCompare(b.name));
  const pages = Math.ceil(sorted.length / 10);
  const current = Math.min(page, Math.max(1, pages));
  const person = faculty.find(f => f.id === selected);
  const cards = [
    { key: '', label: 'Total Faculty', icon: Users, color: 'bg-blue-50 text-blue-700', count: people.length } as const,
    ...roles.map(item => ({ ...item, label: `${item.label}s`, count: people.filter(f => f[item.key] > 0).length })),
  ];
  return <section className="space-y-5">
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map(({ key, label, icon: Icon, color, count }) => (
        <button key={key} aria-pressed={role === key} onClick={() => { setRole(key); setPage(1); }}
          className={`flex items-center justify-between rounded-xl border p-3 text-left shadow-sm sm:p-5 ${
            role === key ? 'border-brandNavy bg-brandNavy text-white' : 'border-brandBorder bg-white text-brandNavy hover:border-brandNavy/40'
          }`}>
          <span>
            <span className={`block text-[11px] font-semibold uppercase tracking-wider ${role === key ? 'text-blue-100' : 'text-mutedSlate'}`}>{label}</span>
            <strong className="mt-1 block font-serif text-3xl font-semibold tabular-nums">{count}</strong>
          </span>
          <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${role === key ? 'bg-brandGold text-brandNavy' : color}`}>
            <Icon size={18} aria-hidden />
          </span>
        </button>
      ))}
    </div>
    <div className="rk-card space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-3" onChangeCapture={() => setPage(1)}>
        <div className="relative mr-auto min-w-0 max-w-md flex-[1_1_18rem]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-mutedSlate" aria-hidden />
          <input className="rk-input pl-10" type="search" aria-label="Search faculty" placeholder={dean ? 'Search faculty name or department' : 'Search faculty name'}
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        {dean && <select className="rk-input sm:max-w-60" aria-label="Department" value={department} onChange={e => setDepartment(e.target.value)}>
          <option value="">All departments</option>
          {Array.from(new Set(faculty.map(f => f.department).filter(Boolean))).sort().map(name => <option key={name}>{name}</option>)}
        </select>}
        <select aria-label="Sort faculty" className="rk-input sm:max-w-44" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="Workload">Highest workload</option><option value="Name">Name (A–Z)</option>
        </select>
      </div>
      {!sorted.length ? <p role="status" className="py-8 text-center text-sm text-mutedSlate">
        {faculty.length ? 'No faculty match these filters.' : 'No active faculty to display.'}
      </p> : <div className="overflow-hidden rounded-xl border border-brandBorder">
        <table className="block w-full text-left text-sm lg:table">
          <caption className="sr-only">Faculty and active research groups</caption>
          <thead className={`${heading} hidden bg-brandSurface lg:table-header-group`}>
            <tr>{['Faculty', ...roles.map(r => r.label), 'Active groups'].map(label =>
              <th key={label} scope="col" className="px-4 py-3 font-semibold">{label}</th>)}
              <th scope="col"><span className="sr-only">Details</span></th>
            </tr>
          </thead>
          <tbody className="block divide-y divide-brandBorder lg:table-row-group">
            {sorted.slice((current - 1) * 10, current * 10).map(f => (
              <tr key={f.id} onClick={openRecord} className="rk-record grid grid-cols-2 gap-3 p-4 hover:bg-brandSurface/70 lg:table-row">
                <td className="col-span-2 font-semibold text-brandNavy lg:px-4 lg:py-5">{f.name}
                  {dean && <span className="mt-1 block text-xs font-normal text-mutedSlate">{f.department}</span>}
                </td>
                {roles.map(r => <td key={r.key} className="tabular-nums lg:px-4"><span className="text-mutedSlate lg:hidden">{r.label}: </span>{f[r.key]}</td>)}
                <td className="font-semibold tabular-nums text-brandNavy lg:px-4"><span className="lg:hidden">Active groups: </span>{workloadTotal(f)}</td>
                <td className="col-span-2 text-right lg:px-4"><RecordDetails title={f.name} onOpen={() => setSelected(f.id)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>}
      <Pages current={current} total={pages} change={setPage} />
    </div>
    {person && <Workload key={person.id} person={person} close={() => setSelected(undefined)} />}
  </section>;
}
