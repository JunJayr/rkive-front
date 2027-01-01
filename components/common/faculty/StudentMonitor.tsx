'use client';

import { useState } from 'react';
import { CircleCheck, Clock3, Info, LockKeyhole, Search, UsersRound } from 'lucide-react';
import { useGetDepartmentStudentMonitorQuery } from '@/redux/features/authApiSlice';
import { useAccountDepartment } from '@/hooks/useAccountDepartment';
import { Notice, RouteSkeleton, StatusBadge } from '../Feedback';
import Drawer from '../workflow/Drawer';
import { openRecord, RecordDetails } from '../workflow/RecordDetails';

const cards = [
  ['Total groups', '', UsersRound, 'bg-blue-50 text-blue-700'],
  ['Approved', 'approved', CircleCheck, 'bg-emerald-50 text-emerald-700'],
  ['Pending', 'submitted', Clock3, 'bg-amber-50 text-amber-700'],
] as const;
const heading = 'text-xs font-semibold uppercase tracking-wider text-slate-600';
const detailRow = 'flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3';

function Stage({ label }: { label: string }) {
  return <span className="inline-block rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-brandNavy">
    {label || 'Registration'}
  </span>;
}

function RegistrationStatus({ status }: { status: string }) {
  return <StatusBadge status={status} label={status === 'submitted' ? 'Pending' : undefined} />;
}

export default function StudentMonitor() {
  const department = useAccountDepartment();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [selectedKey, setSelectedKey] = useState<string>();
  const { data = [], isLoading, isError, refetch } = useGetDepartmentStudentMonitorQuery(undefined, {
    refetchOnMountOrArgChange: true, pollingInterval: 30000,
  });
  if (isLoading) return <RouteSkeleton compact cards={3} label="Loading research groups" />;
  if (isError) return <Notice title="Could not load research groups." tone="error" onRetry={refetch} />;

  const search = query.trim().toLowerCase();
  const selected = data.find(row => row.key === selectedKey);
  const rows = data.filter(row => (!status || row.status === status) &&
    [row.name, row.title, row.adviser, ...(row.members ?? []).map(member => member.name)]
      .join(' ').toLowerCase().includes(search));

  return (
    <section className="space-y-5">
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        {cards.map(([label, filter, Icon, color]) => {
          const active = status === filter;
          return (
            <button key={label} aria-pressed={active} onClick={() => setStatus(filter)}
              className={`flex items-center justify-between rounded-xl border p-3 text-left shadow-sm sm:p-5 ${
                active ? 'border-brandNavy bg-brandNavy text-white' : 'border-brandBorder bg-white text-brandNavy hover:border-brandNavy/40'
              }`}>
              <span>
                <span className={`block text-[10px] font-semibold uppercase tracking-wider sm:text-xs ${active ? 'text-blue-100' : 'text-mutedSlate'}`}>{label}</span>
                <strong className="mt-1 block font-serif text-2xl font-semibold tabular-nums sm:text-3xl">
                  {data.filter(row => !filter || row.status === filter).length}
                </strong>
              </span>
              <span className={`hidden size-10 place-items-center rounded-xl sm:grid ${active ? 'bg-brandGold text-brandNavy' : color}`}>
                <Icon size={19} aria-hidden />
              </span>
            </button>
          );
        })}
      </div>
      <div className="rk-card space-y-4 p-4 sm:p-6">
        <p className="flex items-start gap-3 rounded-lg border border-blue-100 bg-blue-50/60 px-4 py-3 text-sm text-brandNavy">
          <Info size={16} className="mt-0.5 shrink-0" aria-hidden />
          Read-only view. Only the assigned adviser can review registrations and change panel members.
        </p>
        <div className="flex flex-wrap justify-between gap-3">
          <div className="relative min-w-0 max-w-md flex-[1_1_18rem]">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-mutedSlate" aria-hidden />
            <input type="search" className="rk-input pl-10" placeholder="Search student, group, or adviser"
              aria-label="Search student, group, or adviser" value={query} onChange={e => setQuery(e.target.value)} />
          </div>
          <select className="rk-input sm:max-w-52" aria-label="Registration status" value={status} onChange={e => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option value="submitted">Pending</option>
            <option value="approved">Approved</option>
            <option value="revision_required">Revision required</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
        {!rows.length ? <p className="py-8 text-center text-sm text-mutedSlate" role="status">
          {data.length ? 'No groups match these filters.' : 'No registrations in this department yet.'}
        </p> : (
          <div className="overflow-hidden rounded-xl border border-brandBorder">
            <table className="block w-full text-left text-sm lg:table">
              <caption className="sr-only">Department research groups</caption>
              <thead className={`${heading} hidden bg-brandSurface lg:table-header-group`}>
                <tr>{['Student / Research group', 'Assigned adviser', 'Academic stage', 'Status'].map(label =>
                  <th key={label} scope="col" className="px-4 py-3 font-semibold">{label}</th>)}
                  <th scope="col"><span className="sr-only">Details</span></th>
                </tr>
              </thead>
              <tbody className="block divide-y divide-brandBorder lg:table-row-group">
                {rows.map(row => (
                  <tr key={row.key} onClick={openRecord} className="rk-record grid grid-cols-2 items-center gap-3 p-4 hover:bg-brandSurface/70 lg:table-row">
                    <td className="col-span-2 min-w-0 lg:w-1/3 lg:px-4 lg:py-4">
                      <p className="font-semibold text-brandNavy">{row.name}</p>
                      <p className="mt-1 line-clamp-2 break-words text-xs leading-5 text-mutedSlate">
                        {!!row.members?.length && `${row.members.length} ${row.members.length === 1 ? 'member' : 'members'} · `}
                        {row.title || 'Research title pending'}
                      </p>
                    </td>
                    <td className="col-span-2 lg:px-4"><span className="text-mutedSlate lg:hidden">Adviser: </span>{row.adviser || 'Unassigned'}</td>
                    <td className="lg:px-4"><Stage label={row.stage} /></td>
                    <td className="lg:px-4"><RegistrationStatus status={row.status} /></td>
                    <td className="col-span-2 text-right lg:px-4">
                      <RecordDetails title={row.title || row.name} onOpen={() => setSelectedKey(row.key)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {selected && (
        <Drawer title="Student & Group Details" subtitle={department || 'Student Monitoring'} close={() => setSelectedKey(undefined)}
          footer={<p className="flex gap-3 text-sm text-mutedSlate"><LockKeyhole size={16} className="mt-0.5 shrink-0" aria-hidden />
            Department heads have read-only access to this group’s registration and committee.
          </p>}>
          <section className="rounded-xl border border-brandBorder bg-brandSurface/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className={heading}>Group & research overview</h3><Stage label={selected.stage} />
            </div>
            <p className="mt-3 text-lg font-semibold text-brandNavy">{selected.title || 'Research title pending'}</p>
            <h4 className={`${heading} mt-4 border-t border-brandBorder pt-4`}>Group roster</h4>
            <ul className="mt-2 space-y-2 text-sm">
              {selected.members?.length ? selected.members.map((person, index) => (
                <li key={index} className="flex flex-wrap justify-between gap-2">
                  <span>{person.name}{person.is_lead && ' (Lead)'}</span>
                  <span className="font-mono text-xs text-mutedSlate">{person.student_number}</span>
                </li>
              )) : <li>{selected.name}</li>}
            </ul>
          </section>
          <section className="rounded-xl border border-brandBorder">
            <h3 className={`${heading} border-b border-brandBorder px-4 py-3`}>Faculty committee</h3>
            <dl className="divide-y divide-brandBorder text-sm">
              {[
                ['Assigned adviser', selected.adviser], ['Panel chair', selected.chair], ['Panel members', selected.panel?.join(', ')],
              ].map(([label, value]) => <div key={label} className={detailRow}>
                <dt className="text-mutedSlate">{label}</dt><dd className="font-medium">{value || 'Unassigned'}</dd>
              </div>)}
            </dl>
          </section>
          <section className="rounded-xl border border-brandBorder">
            <h3 className={`${heading} border-b border-brandBorder px-4 py-3`}>Registration & approval log</h3>
            <dl className="divide-y divide-brandBorder text-sm">
              <div className={detailRow}><dt className="text-mutedSlate">Registration status</dt><dd><RegistrationStatus status={selected.status} /></dd></div>
              <div className={detailRow}><dt className="text-mutedSlate">Submitted date</dt><dd>{selected.submitted_at
                ? new Date(selected.submitted_at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : 'Not recorded'}</dd></div>
              <div className="px-4 py-3"><dt className="text-mutedSlate">Adviser review notes</dt>
                <dd className="mt-1 whitespace-pre-wrap">{selected.notes || 'No review notes yet.'}</dd>
              </div>
            </dl>
          </section>
        </Drawer>
      )}
    </section>
  );
}
