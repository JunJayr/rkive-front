'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Download, Printer } from 'lucide-react';
import { useGetApplicationsQuery, useGetFacultyWorkloadQuery, useRemindAdviserMutation, type WorkflowApplication } from '@/redux/features/authApiSlice';
import { workflowErrorText } from '../workflow/errors';
import { groupApplications, orderedFaculty, reportCsv, workloadTotal } from './workspaceData';
import { localDay } from '../workflow/schedule';

function download(rows: (string | number)[][], name: string) {
  const url = URL.createObjectURL(new Blob(['\uFEFF', reportCsv(rows)], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `rkive-${name}-${localDay(new Date())}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function AdviserReminder({ app }: { app: WorkflowApplication }) {
  const [remind, result] = useRemindAdviserMutation();
  if (!['submitted', 'pending'].includes(app.status) || app.panel_confirmations?.pending?.length || app.panel_confirmations?.declined?.length) return null;
  return <div className="mt-2 text-xs print:hidden">
    {result.data ? <span role="status" className="text-success">{result.data.message}</span> :
      <button className="rk-link !text-xs" disabled={result.isLoading} onClick={() => {
        if (window.confirm(`Send an in-app reminder to the adviser for “${app.research_title}”?`)) {
          void remind({ id: app.application_id, attempt: app.attempt });
        }
      }}>Remind adviser</button>}
    {result.error && <p role="alert" className="text-rose-800">{workflowErrorText(result.error)}</p>}
  </div>;
}

export default function DepartmentReports({ directory, initialStage }: { directory: boolean; initialStage: string | null }) {
  const [search, setSearch] = useState('');
  const [stage, setStage] = useState(initialStage ?? '');
  const [status, setStatus] = useState('');
  const [department, setDepartment] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [waiting, setWaiting] = useState(false);
  const options = { pollingInterval: 60000, refetchOnMountOrArgChange: true };
  const workload = useGetFacultyWorkloadQuery(undefined, { ...options, skip: !directory });
  const applications = useGetApplicationsQuery({ scope: 'department' }, { ...options, skip: directory });
  const source = directory ? workload : applications;
  if (source.isError) return <button className="rk-btn-secondary" onClick={() => source.refetch()}>Could not load records. Retry</button>;
  if (source.isLoading) return <p role="status">Loading records…</p>;
  const needle = search.trim().toLowerCase();
  const faculty = orderedFaculty(workload.currentData ?? []);
  const people = faculty.filter(row => (!department || row.department === department)
    && `${row.name} ${row.department}`.toLowerCase().includes(needle));
  const groups = groupApplications(applications.currentData ?? []);
  const filtered = groups.filter(([app]) => {
    const date = (app.submitted_at || app.created_at || '').slice(0, 10);
    return (!stage || app.stage === stage) && (!status || app.status === status)
      && (!from || date >= from) && (!to || (date && date <= to))
      && (!waiting || (['submitted', 'pending', 'adviser_endorsed', 'panel_review', 'recommended'].includes(app.status)
        && app.submitted_at && Date.now() - Date.parse(app.submitted_at) >= 7 * 86400000))
      && [app.research_title, app.lead_researcher, app.adviser_name, app.department].join(' ').toLowerCase().includes(needle);
  });
  const rows = directory ? [
    ['Faculty', 'Department', 'Adviser', 'Chair', 'Member', 'Total'],
    ...people.map(f => [f.name, f.department, f.adviser, f.chair, f.member, workloadTotal(f)]),
  ] : [
    ['Research title', 'Lead researcher', 'Department', 'Adviser', 'Stage', 'Status', 'Submitted'],
    ...filtered.map(([a]) => [a.research_title, a.lead_researcher, a.department, a.adviser_name || a.adviser || '',
      a.stage_label, a.status, a.submitted_at?.slice(0, 10) || '']),
  ];
  return <section className="rk-card rk-print-report overflow-hidden !rounded-2xl">
    <div className="flex flex-wrap items-center justify-between gap-3 p-5">
      <div>
        <h2 className="text-lg font-semibold text-brandNavy">{directory ? 'College faculty workload' : 'Department research progress'}</h2>
        <p className="mt-1 max-w-2xl text-sm text-mutedSlate">{directory
          ? 'Active faculty accounts and their open defense applications across departments. Each application counts once per person.'
          : 'Furthest defense stage by nomination. Applications without a linked nomination appear separately. Expand a title for its history.'}</p>
      </div>
      <div className="flex flex-wrap gap-2 print:hidden">
        <button className="rk-btn-secondary" onClick={() => window.print()}><Printer size={16} aria-hidden />Print</button>
        <button className="rk-btn-primary" disabled={rows.length === 1} onClick={() => download(rows, directory ? 'workload' : 'progress')}><Download size={16} aria-hidden />Export CSV</button>
      </div>
    </div>
    <div className="flex flex-wrap items-end gap-3 border-y border-brandBorder bg-brandSurface/60 p-5 print:hidden">
      <label className="min-w-0 flex-auto"><span className="rk-label">Search</span>
        <input className="rk-input" type="search" placeholder={directory ? 'Name or department' : 'Title, researcher or adviser'} value={search} onChange={e => setSearch(e.target.value)} /></label>
      {directory ? <label className="min-w-0"><span className="rk-label">Department</span>
        <select className="rk-input" value={department} onChange={e => setDepartment(e.target.value)}>
          <option value="">All departments</option>
          {Array.from(new Set(faculty.map(f => f.department).filter(Boolean))).sort().map(item => <option key={item}>{item}</option>)}
        </select>
      </label> : <>
        <label><span className="rk-label">Stage</span><select className="rk-input" value={stage} onChange={e => setStage(e.target.value)}>
          <option value="">All stages</option><option value="concept">Concept</option><option value="proposal">Proposal</option><option value="final">Final</option>
        </select></label>
        <label><span className="rk-label">Status</span><select className="rk-input" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {Array.from(new Set(groups.map(([a]) => a.status))).sort().map(item => <option key={item} value={item}>{item.replaceAll('_', ' ')}</option>)}
        </select></label>
        <label><span className="rk-label">From</span><input type="date" className="rk-input" value={from} max={to} onChange={e => setFrom(e.target.value)} /></label>
        <label><span className="rk-label">Through</span><input type="date" className="rk-input" value={to} min={from} onChange={e => setTo(e.target.value)} /></label>
        <label className="flex items-center gap-2 py-2 text-sm"><input className="accent-brandNavy" type="checkbox" checked={waiting} onChange={e => setWaiting(e.target.checked)} />Pending 7+ days since submission</label>
      </>}
    </div>
    <p role="status" className="px-5 py-3 text-xs text-mutedSlate">{rows.length - 1} {directory ? 'faculty members' : 'research groups'}
      {waiting && ' · You can remind the assigned adviser once every 24 hours while endorsement is pending.'}</p>
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="bg-brandNavy-50 text-xs text-brandNavy"><tr>
          {rows[0].map(label => <th className="px-5 py-3" key={label}>{label}</th>)}
        </tr></thead>
        <tbody className="divide-y divide-brandBorder">
          {rows.slice(1).map((row, i) => <tr className="align-top hover:bg-brandSurface/50" key={directory ? people[i].id : filtered[i][0].application_id}>
            {row.map((cell, j) => <td key={j} className="px-5 py-4 first:font-semibold first:text-brandNavy">
              {!directory && !j ? <><details className="min-w-48">
                <summary className="cursor-pointer">{cell || 'Untitled defense'}</summary>
                <ul className="mt-3 space-y-2 border-l-2 border-brandGold pl-3 text-xs">
                  {filtered[i].map(app => <li key={app.application_id}><Link href={`/faculty/applications?id=${app.application_id}`} className="hover:underline">
                    {app.stage_label} · {app.status.replaceAll('_', ' ')} →
                  </Link></li>)}
                </ul>
              </details>
              {waiting && <AdviserReminder key={filtered[i][0].attempt} app={filtered[i][0]} />}
              </> : !directory && j === 5 ? <span className="capitalize">{String(cell).replaceAll('_', ' ')}</span> : cell === '' ? '—' : cell}
            </td>)}
          </tr>)}
        </tbody>
      </table>
    </div>
    {rows.length === 1 && <p className="p-6 text-center text-sm text-mutedSlate">No records match these filters.</p>}
  </section>;
}
