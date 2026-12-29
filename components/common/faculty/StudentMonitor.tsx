'use client';

import { useState } from 'react';
import { StatusBadge } from '../Feedback';
import { GroupRoster } from '../workflow/ManagePanelRoster';
import { useGetDepartmentStudentMonitorQuery } from '@/redux/features/authApiSlice';

export default function StudentMonitor() {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const { data = [], isLoading, isError, refetch } = useGetDepartmentStudentMonitorQuery(undefined, {
    refetchOnMountOrArgChange: true, pollingInterval: 30000,
  });
  const search = query.trim().toLowerCase();
  const rows = data.filter(row => (!status || row.status === status)
    && `${row.name} ${row.adviser}`.toLowerCase().includes(search));
  return (
    <section className="space-y-4 rounded-xl border border-brandBorder bg-white p-5">
      {!isLoading && !isError && <div className="grid grid-cols-3 gap-2">
        {[['Total', ''], ['Approved', 'approved'], ['Pending', 'submitted']].map(([label, value]) =>
          <button key={label} aria-pressed={status === value} onClick={() => setStatus(value)}
            className={`rounded-xl border p-3 text-left text-xs sm:p-5 sm:text-sm ${status === value ? 'border-brandNavy bg-brandNavy text-white' : 'border-brandBorder text-brandNavy'}`}>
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
        : isLoading ? <p role="status">Loading registrations…</p>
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
