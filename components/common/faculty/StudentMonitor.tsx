'use client';

import { useState } from 'react';
import { RouteSkeleton, StatusBadge } from '../Feedback';
import { CircleCheck, Clock3, GraduationCap } from 'lucide-react';
import { GroupRoster } from '../workflow/ManagePanelRoster';
import StatCard from '../workflow/StatCard';
import Drawer from '../workflow/Drawer';
import { openRecord, RecordDetails } from '../workflow/RecordDetails';
import { useGetDepartmentStudentMonitorQuery } from '@/redux/features/authApiSlice';

export default function StudentMonitor() {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [selectedKey, setSelectedKey] = useState<string>();
  const { data = [], isLoading, isError, refetch } = useGetDepartmentStudentMonitorQuery(undefined, {
    refetchOnMountOrArgChange: true, pollingInterval: 30000,
  });
  const search = query.trim().toLowerCase();
  const selected = data.find(row => row.key === selectedKey);
  if (isLoading) return <RouteSkeleton compact cards={3} label="Loading registrations" />;
  const rows = data.filter(row => (!status || row.status === status)
    && `${row.name} ${row.adviser}`.toLowerCase().includes(search));
  return (
    <section className="space-y-4">
      {!isError && <div className="grid gap-3 sm:grid-cols-3 lg:gap-5">
        {([
          ['Total', '', GraduationCap, 'navy'],
          ['Approved', 'approved', CircleCheck, 'success'],
          ['Pending', 'submitted', Clock3, 'warning'],
        ] as const).map(([label, filter, icon, tone]) =>
          <StatCard key={label} label={label} icon={icon} tone={status === filter ? 'primary' : tone}
            value={data.filter(row => !filter || row.status === filter).length}
            pressed={status === filter} onClick={() => setStatus(filter)} />)}
      </div>}
      <div className="rk-card space-y-4 p-5">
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
            <thead className="text-mutedSlate"><tr><th>Student</th><th>Assigned adviser</th><th>Status</th><th>Submitted</th><th scope="col"><span className="sr-only">Details and panel</span></th></tr></thead>
            <tbody>{rows.map(row => (
              <tr className="rk-record border-t border-brandBorder" key={row.key} onClick={openRecord}>
                <td className="py-3 pr-3 font-semibold text-brandNavy">{row.name || '—'}</td><td className="pr-3">{row.adviser || 'Unassigned'}</td>
                <td className="pr-3"><StatusBadge status={row.status} /></td>
                <td>{row.submitted_at ? new Date(row.submitted_at).toLocaleDateString() : '—'}</td>
                <td className="py-3 pl-3"><div className="flex flex-wrap items-center justify-end gap-3">
                  {row.status === 'approved' && <GroupRoster studentKey={row.key} />}
                  <RecordDetails title={row.name || 'student'} onOpen={() => setSelectedKey(row.key)} />
                </div></td>
              </tr>
            ))}</tbody>
          </table>
        </div>}
      </div>
      {selected && !isError && <Drawer title="Student registration details" close={() => setSelectedKey(undefined)}>
        <section className="rk-card space-y-4 p-5">
          <h2 className="text-lg font-bold text-brandNavy">{selected.name || 'Student'}</h2>
          <dl className="grid gap-4 text-sm">
            <div><dt className="rk-label">Assigned adviser</dt><dd>{selected.adviser || 'Unassigned'}</dd></div>
            <div><dt className="rk-label">Registration status</dt><dd><StatusBadge status={selected.status} /></dd></div>
            <div><dt className="rk-label">Submitted</dt><dd>{selected.submitted_at ? new Date(selected.submitted_at).toLocaleString() : '—'}</dd></div>
          </dl>
        </section>
      </Drawer>}
    </section>
  );
}
