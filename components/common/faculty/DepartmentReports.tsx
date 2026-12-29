'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Download, Printer } from 'lucide-react';
import { useGetApplicationsQuery, useGetFacultyWorkloadQuery, useRemindAdviserMutation, type WorkflowApplication } from '@/redux/features/authApiSlice';
import { workflowErrorText } from '../workflow/errors';
import { groupApplications, orderedFaculty, reportCsv, workloadTotal } from './workspaceData';
import { localDay } from '../workflow/schedule';
import Drawer from '../workflow/Drawer';
import { StatusBadge } from '../Feedback';
import { Metrics } from './Metrics';

const stages = ['concept', 'proposal', 'final'];
const readableDate = (date?: string | null) => date ? new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';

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
  const [tab, setTab] = useState('All groups');
  const [advanced, setAdvanced] = useState(!!initialStage);
  const [sort, setSort] = useState(directory ? 'Workload' : 'Newest');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<number>();
  const waiting = tab === 'Pending 7+ days';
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
  if (sort === 'Name') people.sort((a,b) => a.name.localeCompare(b.name));
  const groups = groupApplications(applications.currentData ?? []);
  const filtered = groups.filter(([app]) => {
    const date = (app.submitted_at || app.created_at || '').slice(0, 10);
    return (!stage || app.stage === stage) && (!status || app.status === status)
      && (tab !== 'Completed' || (app.stage === 'final' && app.status === 'approved'))
      && (!from || date >= from) && (!to || (date && date <= to))
      && (!waiting || (['submitted', 'pending', 'adviser_endorsed', 'panel_review', 'recommended'].includes(app.status)
        && app.submitted_at && Date.now() - Date.parse(app.submitted_at) >= 7 * 86400000))
      && [app.research_title, app.lead_researcher, app.adviser_name, app.department].join(' ').toLowerCase().includes(needle);
  }).sort(([a],[b]) => sort === 'Title' ? a.research_title.localeCompare(b.research_title)
    : (sort === 'Newest' ? 1 : -1) * (b.submitted_at || b.created_at || '').localeCompare(a.submitted_at || a.created_at || ''));
  const history = filtered.find(([a]) => a.application_id === selected);
  const rows = directory ? [
    ['Faculty', 'Department', 'Adviser', 'Chair', 'Member', 'Total'],
    ...people.map(f => [f.name, f.department, f.adviser, f.chair, f.member, workloadTotal(f)]),
  ] : [
    ['Research title', 'Lead researcher', 'Department', 'Adviser', 'Stage', 'Status', 'Submitted'],
    ...filtered.map(([a]) => [a.research_title, a.lead_researcher, a.department, a.adviser_name || a.adviser || '',
      a.stage_label, a.status, a.submitted_at?.slice(0, 10) || '']),
  ];
  const count = rows.length - 1;
  const current = Math.min(page, Math.max(1, Math.ceil(count / 10)));
  const start = (current - 1) * 10;
  const stageCounts = stages.map(value => filtered.filter(([a]) => a.stage === value).length);
  const statuses = new Map<string, number>();
  for (const [app] of filtered) statuses.set(app.status, (statuses.get(app.status) ?? 0) + 1);
  return <section className="rk-print-report space-y-4">
    {directory ? <Metrics items={[
      ['Faculty', count], ['Advising', people.reduce((sum,f) => sum + f.adviser, 0)],
      ['Chairing', people.reduce((sum,f) => sum + f.chair, 0)], ['Memberships', people.reduce((sum,f) => sum + f.member, 0)],
    ]} /> : <>
      <Metrics items={ [['Groups', count], ['Concept', stageCounts[0]], ['Proposal', stageCounts[1]], ['Final', stageCounts[2]]] } />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rk-card space-y-3 p-5">
          <h2 className="font-sans text-base font-bold text-brandNavy">Research progress</h2>
          {stages.map((s,i) => <div key={s} className="flex items-center gap-3 text-sm capitalize">
            <span className="w-20">{s}</span><div className="h-2 grow overflow-hidden rounded-full bg-brandSurface">
              <div className="h-full rounded-full bg-brandNavy" style={{width:`${100*stageCounts[i]/(count || 1)}%`}} /></div>{stageCounts[i]}
          </div>)}
        </div>
        <div className="rk-card p-5">
          <h2 className="mb-3 font-sans text-base font-bold text-brandNavy">Application status</h2>
          <div className="grid gap-3 sm:grid-cols-2">{Array.from(statuses, ([value,n]) =>
            <div key={value} className="flex items-center justify-between gap-2 text-sm"><StatusBadge status={value}/><strong>{n}</strong></div>)}</div>
        </div>
      </div>
    </>}
    <div className="rk-card overflow-hidden" onChangeCapture={() => setPage(1)}>
    <div className="flex flex-wrap items-center justify-between gap-3 p-5">
      <div>
        <h2 className="text-lg font-semibold text-brandNavy">{directory ? 'College faculty workload' : 'Department research progress'}</h2>
        <p className="mt-1 max-w-2xl text-sm text-mutedSlate">{directory
          ? 'Active faculty accounts and their open defense applications across departments. Each application counts once per person.'
          : 'Furthest defense stage per nomination. Unlinked applications appear separately. Completed means final defense approved.'}</p>
      </div>
      <div className="flex flex-wrap gap-2 print:hidden">
        <button className="rk-btn-secondary" onClick={() => window.print()}><Printer size={16} aria-hidden />Print</button>
        <button className="rk-btn-primary" disabled={rows.length === 1} onClick={() => download(rows, directory ? 'workload' : 'progress')}><Download size={16} aria-hidden />Export CSV</button>
      </div>
    </div>
    {!directory && <div className="flex flex-wrap gap-2 px-5 pb-3 print:hidden">
      {['All groups','Pending 7+ days','Completed'].map(label => <button key={label} aria-pressed={label === tab}
        className={`rounded-lg px-3 py-2 text-sm font-semibold ${tab === label ? 'bg-brandNavy text-white' : 'bg-brandSurface text-brandNavy'}`}
        onClick={() => { setTab(label); setPage(1); }}>{label}</button>)}
    </div>}
    <div className="flex flex-wrap items-end gap-3 border-y border-brandBorder bg-brandSurface/60 p-5 print:hidden">
      <label className="min-w-0 flex-auto"><span className="rk-label">Search</span>
        <input className="rk-input" type="search" placeholder={directory ? 'Name or department' : 'Title, researcher or adviser'} value={search} onChange={e => setSearch(e.target.value)} /></label>
      <label><span className="rk-label">Sort</span><select className="rk-input" value={sort} onChange={e=>setSort(e.target.value)}>
        {(directory ? ['Workload','Name'] : ['Newest','Oldest','Title']).map(item => <option key={item}>{item}</option>)}
      </select></label>
      {directory ? <label className="min-w-0"><span className="rk-label">Department</span>
        <select className="rk-input" value={department} onChange={e => setDepartment(e.target.value)}>
          <option value="">All departments</option>
          {Array.from(new Set(faculty.map(f => f.department).filter(Boolean))).sort().map(item => <option key={item}>{item}</option>)}
        </select>
      </label> : <>
        <button className="rk-btn-secondary" aria-expanded={advanced} onClick={() => setAdvanced(!advanced)}>Filters{[stage,status,from,to].some(Boolean) ? ' •' : ''}</button>
        {advanced && <div className="flex w-full flex-wrap items-end gap-3">
        <label><span className="rk-label">Stage</span><select aria-label="Stage" className="rk-input" value={stage} onChange={e => setStage(e.target.value)}>
          <option value="">All stages</option><option value="concept">Concept</option><option value="proposal">Proposal</option><option value="final">Final</option>
        </select></label>
        <label><span className="rk-label">Status</span><select className="rk-input" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {Array.from(new Set(groups.map(([a]) => a.status))).sort().map(item => <option key={item} value={item}>{item.replaceAll('_', ' ')}</option>)}
        </select></label>
        <label><span className="rk-label">From</span><input type="date" className="rk-input" value={from} max={to} onChange={e => setFrom(e.target.value)} /></label>
        <label><span className="rk-label">Through</span><input type="date" className="rk-input" value={to} min={from} onChange={e => setTo(e.target.value)} /></label>
        <button className="rk-link" onClick={() => { setStage(''); setStatus(''); setFrom(''); setTo(''); setPage(1); }}>Clear filters</button>
        </div>}
      </>}
    </div>
    <p role="status" className="px-5 py-3 text-xs text-mutedSlate">{rows.length - 1} {directory ? 'faculty members' : 'research groups'}
      {waiting && ' · You can remind the assigned adviser once every 24 hours while endorsement is pending.'}</p>
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="bg-brandNavy-50 text-xs text-brandNavy"><tr>
          {(directory ? rows[0] : ['Research title','Adviser','Progress','Status','Submitted']).map(label => <th className="px-5 py-3" key={label}>{label}</th>)}
        </tr></thead>
        <tbody className="divide-y divide-brandBorder">
          {rows.slice(1).map((row, i) => {
            const visible = i >= start && i < start + 10 ? '' : 'hidden print:table-row';
            if (directory) return <tr className={visible} key={people[i].id}>
              {row.map((cell,j) => <td key={j} className="px-5 py-4 first:font-semibold first:text-brandNavy">{cell}</td>)}
            </tr>;
            const [a] = filtered[i];
            return <tr key={a.application_id} className={`${visible} cursor-pointer hover:bg-brandSurface`} onClick={() => setSelected(a.application_id)}>
              <td className="px-5 py-4"><button className="text-left font-semibold text-brandNavy">{a.research_title || 'Untitled defense'}</button>
                <span className="mt-1 block text-xs text-mutedSlate">{a.lead_researcher}</span></td>
              <td className="px-5">{a.adviser_name || a.adviser || '—'}</td>
              <td className="px-5"><div className="mb-1 flex gap-1">{stages.map(value => <span key={value}
                className={`h-1.5 w-5 rounded-full ${filtered[i].some(item => item.stage === value) ? 'bg-brandNavy' : 'bg-slate-200'}`} />)}</div>{a.stage_label}</td>
              <td className="px-5"><StatusBadge status={a.status} /></td>
              <td className="px-5">{readableDate(a.submitted_at)}</td>
            </tr>;
          })}
        </tbody>
      </table>
    </div>
    {rows.length === 1 && <p className="p-6 text-center text-sm text-mutedSlate">No records match these filters.</p>}
    {count > 10 && <div className="flex flex-wrap items-center justify-end gap-3 border-t border-brandBorder p-4 text-sm print:hidden">
      {start+1}–{Math.min(start+10,count)} of {count}
      <button className="rk-btn-secondary" disabled={!start} onClick={()=>setPage(current-1)}>Previous</button>
      <button className="rk-btn-secondary" disabled={start+10>=count} onClick={()=>setPage(current+1)}>Next</button>
    </div>}
    </div>
    {history && <Drawer title="Research Progress" close={() => setSelected(undefined)}>
      <h3 className="text-xl font-bold text-brandNavy">{history[0].research_title}</h3>
      <p>{history[0].lead_researcher} · {history[0].department}</p>
      <ol className="space-y-5 border-l-2 border-brandGold pl-5">{[...history].reverse().map(app =>
        <li className="space-y-2" key={app.application_id}>
          <strong>{app.stage_label}</strong> <StatusBadge status={app.status} />
          <p className="text-sm text-mutedSlate">Submitted: {readableDate(app.submitted_at)}</p>
          <Link className="rk-link" href={`/faculty/approvals?id=${app.application_id}`}>View Application →</Link>
        </li>)}</ol>
      {waiting && <AdviserReminder app={history[0]} />}
    </Drawer>}
  </section>;
}
