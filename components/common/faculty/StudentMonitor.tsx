'use client';

import { useState } from 'react';
import { RouteSkeleton, StatusBadge } from '../Feedback';
import { CircleCheck, Clock3, GraduationCap } from 'lucide-react';
import { GroupRoster } from '../workflow/ManagePanelRoster';
import { useGetDepartmentStudentMonitorQuery } from '@/redux/features/authApiSlice';

export default function StudentMonitor() {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const { data = [], isLoading, isError, refetch } = useGetDepartmentStudentMonitorQuery(undefined, {
    refetchOnMountOrArgChange: true, pollingInterval: 30000,
  });
  const search = query.trim().toLowerCase();
  if (isLoading) return <RouteSkeleton compact cards={3} label="Loading registrations" />;
  const rows = data.filter(row => (!status || row.status === status)
    && `${row.name} ${row.adviser}`.toLowerCase().includes(search));
  return (
    <section className="space-y-4 rounded-xl border border-brandBorder bg-white p-5">
      {!isLoading && !isError && <div className="grid grid-cols-3 gap-2">
        {([['Total', '', GraduationCap, 'bg-blue-50 text-blue-700'], ['Approved', 'approved', CircleCheck, 'bg-emerald-50 text-emerald-700'],
          ['Pending', 'submitted', Clock3, 'bg-orange-50 text-orange-700']] as const).map(([label, value, Icon, color]) =>
          <button key={label} aria-pressed={status === value} onClick={() => setStatus(value)}
            className={`rounded-xl border p-3 text-left text-xs sm:p-5 sm:text-sm ${status === value ? 'border-brandNavy bg-brandNavy text-white' : 'border-brandBorder text-brandNavy'}`}>
            <span className={`mb-2 grid size-8 place-items-center rounded-lg ${status === value ? 'bg-brandGold text-brandNavy' : color}`}><Icon size={17} aria-hidden /></span>
            {label}<strong className="mt-1 block text-2xl">{data.filter(row => !value || row.status === value).length}</strong>
          </button>)}
      </div>}
      <p className="text-sm text-mutedSlate">Read-only view. Only the student’s assigned adviser can review a registration.</p>
      <div className="flex flex-wrap gap-3">
        <input type="search" className="rk-input flex-1" placeholder="Search student or adviser" aria-label="Search student or adviser"
          value={query} onChange={e => setQuery(e.target.value)} />
        <select className="rk-input max-w-52" aria-label="Registration status" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option value="submitted">Submitted</option>
          <option value="approved">Approved</option>
          <option value="revision_required">Revision required</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>
      {isError ? <button className="rk-link" onClick={() => refetch()}>Could not load registrations. Retry</button>
        : !rows.length ? <p role="status">No matching registrations.</p>
        : <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-mutedSlate"><tr><th>Student</th><th>Assigned adviser</th><th>Status</th><th>Submitted</th><th>Panel</th></tr></thead>
            <tbody>{rows.map(row => (
              <tr className="border-t border-brandBorder" key={row.key}>
                <td className="py-3 pr-3">{row.name || '—'}</td><td className="pr-3">{row.adviser || 'Unassigned'}</td>
                <td className="pr-3"><StatusBadge status={row.status} /></td>
                <td>{row.submitted_at ? new Date(row.submitted_at).toLocaleDateString() : '—'}</td>
                <td>{row.status === 'approved' && <GroupRoster studentKey={row.key} />}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>}
    </section>
  );
}
