'use client';

import { Fragment, useId, useRef, useState, type ReactNode } from 'react';
import { Archive, ArchiveRestore, ArrowDownUp, Building2, Ellipsis, Eye, FilePenLine, Search, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { ActionSpinner, EmptyState, Notice, StatusBadge } from '@/components/common/Feedback';
import { useGetReviewVisibilityQuery, useSetReviewVisibilityMutation } from '@/redux/features/authApiSlice';
import Panel from './Panel';
import FilterToggle from './FilterToggle';
import { workflowErrorText } from './errors';
import { filterReviews, tabs, type Outcome, type ReviewItem, type Tab } from './reviewFilters';

const columns = 'xl:grid xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_6.5rem_8rem_10rem] xl:items-center xl:gap-3';

function ReviewMenu({ token, archived, title }: { token: string; archived: boolean; title: string }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const [update, { isLoading }] = useSetReviewVisibilityMutation();
  const change = async (action: 'delete' | 'archive' | 'restore') => {
    setOpen(false);
    if (action === 'delete' && !window.confirm(`Delete “${title}” from your requests? This cannot be undone. The official decision and signed records will remain intact.`)) return;
    try {
      await update({ token, action }).unwrap();
      toast.success(action === 'delete' ? 'Removed from your queue.' : action === 'archive' ? 'Review archived.' : 'Review restored.');
    } catch (err) { toast.error(workflowErrorText(err)); }
  };
  return <div className="relative" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
    onKeyDown={e => { if (e.key === 'Escape') { setOpen(false); button.current?.focus(); } }}>
    <button ref={button} type="button" disabled={isLoading} aria-expanded={open} aria-label={`More actions for ${title}`}
      className="grid size-9 place-items-center rounded-lg hover:bg-brandNavy-50" onClick={() => setOpen(!open)}><Ellipsis size={19} /></button>
    {open && <div className="absolute right-0 top-full z-20 w-40 rounded-lg border border-brandBorder bg-white p-1 shadow-lg">
      <button className="flex w-full items-center gap-2 rounded-md p-3 hover:bg-brandSurface" onClick={() => change(archived ? 'restore' : 'archive')}>
        {archived ? <><ArchiveRestore size={15} /> Restore</> : <><Archive size={15} /> Archive</>}
      </button>
      <button className="flex w-full items-center gap-2 rounded-md p-3 text-danger hover:bg-rose-50" onClick={() => change('delete')}><Trash2 size={15} /> Delete</button>
    </div>}
  </div>;
}

export default function ReviewQueue<T extends ReviewItem>({
  title, icon, description, initialSelection, items: allItems, loading, failed, onRetry, children,
  initialTab = 'Needs Review', defense, faculty = false,
}: {
  initialSelection?: string | null;
  initialTab?: Tab;
  defense?: 'department_head' | 'dean';
  faculty?: boolean;
  title: string; icon: ReactNode; description: string; items: T[];
  loading: boolean; failed: boolean; onRetry: () => void;
  children: (item: T, close: () => void) => ReactNode;
}) {
  const visibility = useGetReviewVisibilityQuery(undefined, { skip: !!defense || faculty });
  const [archived, setArchived] = useState(false);
  const [selection, setSelection] = useState(initialSelection ? (defense ? initialSelection : `${initialSelection}:Needs Review`) : '');
  const state = (item: T) => item.token && ['Approved', 'Declined'].includes(item.outcome) ? visibility.data?.[item.token] : undefined;
  const items = allItems.filter(item => archived ? state(item) === 'archive' : !state(item));
  const selected = items.find(item => `${item.id}:${item.outcome}` === selection || (defense && item.id === selection));
  const [tab, setTab] = useState<Tab>(initialTab);
  const [stage, setStage] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [newest, setNewest] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const filtersId = useId();
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const departments = Array.from(new Set([...items.map(item => item.department), department].filter(Boolean))).sort();
  const scoped = items.filter(item => (!stage || item.stage === stage) && (!status || item.status === status));
  const { counts, pages, current, rows } = filterReviews(scoped, tab, search, department, newest, page, size);
  const only = items.length ? items[0].kind : undefined;
  const context = only && items.every(item => item.kind === only) ? only : '';
  const labels = {
    'Needs Review': context === 'invitation' ? 'Needs Response' : 'Needs Review',
    Approved: defense === 'department_head' ? 'Recommended' : context === 'invitation' ? 'Accepted' : context === 'adviser' ? 'Endorsed' : 'Approved',
    Declined: defense ? 'Returned' : 'Declined', 'All Submissions': 'All Submissions',
  };
  const filtered = Boolean(search.trim() || department || stage || status);
  const placeholder = faculty ? 'Search by name or email' : 'Search by name, email or research title';
  const control = 'rk-input border-slate-300 focus:ring-brandGold/40';
  const fieldIcon = 'pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mutedSlate';
  return (
    <Panel title={<span className="flex items-center gap-2">{icon}{title}</span>}
      actions={(archived || allItems.some(item => state(item) === 'archive')) &&
        <button className="rk-btn-secondary rk-btn-sm" aria-pressed={archived}
          onClick={() => { setArchived(!archived); setTab(archived ? 'Needs Review' : 'All Submissions'); setPage(1); setDepartment(''); setSearch(''); }}>
          <Archive size={14} />{archived ? 'Back to submissions' : 'Archived'}
        </button>}
      description={description} ariaLabel={title} padded={false}>
      <div className="grid grid-cols-2 gap-x-4 border-b border-brandBorder px-5 sm:flex sm:flex-wrap sm:gap-x-6 sm:px-6"
        role="group" aria-label={`${title} filters`}>
        {tabs.map(key => (
          <button key={key} type="button" aria-pressed={key === tab} onClick={() => { setTab(key); setPage(1); }}
            className={`flex min-h-12 items-center gap-2 border-b-2 py-2 text-xs font-bold ${key === tab
              ? 'border-brandGold text-brandNavy' : 'border-transparent text-slate-600 hover:text-brandNavy'}`}>
            {labels[key]}
            <span className={`rounded-full px-2 py-0.5 ${key === tab ? 'bg-brandNavy text-white' : 'bg-brandSurface'}`}>{counts[key]}</span>
          </button>
        ))}
      </div>
      <div className="border-b border-brandBorder px-5 py-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-[1_1_14rem]"><Search className={fieldIcon} size={17} />
        <input type="search" className={`${control} pl-10`} placeholder={placeholder}
          aria-label={placeholder} value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} /></div>
        <FilterToggle expanded={expanded} toggle={() => setExpanded(!expanded)} controls={filtersId}
          count={[department, !newest, stage, status].filter(Boolean).length} />
        </div>
        <div id={filtersId} hidden={!expanded}>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {defense && <>
          <select className={control} aria-label="Defense stage" value={stage} onChange={e => { setStage(e.target.value); setPage(1); }}>
            <option value="">All stages</option>
            {Array.from(new Set(items.map(item => item.stage).filter(Boolean))).sort().map(s => <option key={s}>{s}</option>)}
          </select>
          <select className={control} aria-label="Application status" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            {Array.from(new Set(items.map(item => item.status).filter(Boolean))).sort().map(s => <option key={s} value={s}>{s?.replaceAll('_',' ')}</option>)}
          </select>
        </>}
        <div className="relative"><Building2 className={fieldIcon} size={16} />
        <select className={`${control} pl-10 pr-8`} aria-label="Department" value={department} onChange={e => { setDepartment(e.target.value); setPage(1); }}>
          <option value="">All departments</option>
          {departments.map(name => <option key={name}>{name}</option>)}
        </select></div>
        <div className="relative"><ArrowDownUp className={fieldIcon} size={16} />
        <select className={`${control} pl-10 pr-8`} aria-label="Sort by date" value={newest ? 'new' : 'old'}
          onChange={e => { setNewest(e.target.value === 'new'); setPage(1); }}>
          <option value="new">Newest first</option><option value="old">Oldest first</option>
        </select></div>
        </div>
        </div>
      </div>
      {failed || visibility.isError ? <div className="p-4"><Notice title="Requests could not be loaded" tone="error" onRetry={() => { onRetry(); if (visibility.isError) void visibility.refetch(); }} /></div>
        : loading || visibility.isLoading ? <div className="p-5"><ActionSpinner label="Loading requests" /></div>
        : !rows.length ? <div className="p-5">
          <EmptyState title={filtered ? 'No matching submissions' : archived ? 'No archived reviews here' : tab === 'Needs Review' ? 'You’re all caught up'
            : tab === 'All Submissions' ? 'No submissions yet' : `No ${labels[tab].toLowerCase()} submissions`}
            description={filtered ? 'Try a different name, email, title or department.'
              : archived ? 'Archived decisions appear here until you restore or delete them.'
              : tab === 'Needs Review' ? `New ${title.toLowerCase()} tasks and resubmissions will appear here.`
              : tab === 'Declined' ? 'Declined submissions and requests for revision will appear here.'
              : 'Submissions and your decisions will appear here as they are recorded.'} />
        </div> : <>
          <div className={`${columns} hidden border-b border-brandBorder bg-brandSurface px-6 py-3 text-[11px] font-bold uppercase tracking-wider text-mutedSlate`}>
            <span>{faculty ? 'Faculty applicant' : items[0]?.kind === 'registration' ? 'Student' : 'Research title & lead'}</span><span>Department</span><span>Date</span><span>{defense || faculty ? 'Status' : 'Your status'}</span><span className="pl-8">Actions</span>
          </div>
          <ul className="divide-y divide-brandBorder">{rows.map(item => {
            const actionable = item.outcome === 'Needs Review';
            const key = `${item.id}:${item.outcome}`;
            return <li key={key} className={`${columns} flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 text-xs text-mutedSlate transition-colors hover:bg-brandSurface/70 sm:px-6`}>
              <div className="w-full min-w-0 [overflow-wrap:anywhere]">
                <h3 className="font-sans text-sm font-bold leading-5 text-brandNavy">{item.title}</h3>
                <p className="mt-1">{[item.subtitle, item.role].filter(Boolean).join(' · ')}</p>
              </div>
              <div className="flex w-full flex-wrap gap-x-4 gap-y-1 xl:contents">
                <span className="[overflow-wrap:anywhere]"><span className="font-semibold xl:sr-only">Department: </span>{item.department || '—'}</span>
                <span><span className="font-semibold xl:sr-only">Date: </span>{item.date ? new Date(item.date).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}</span>
              </div>
              <div>{defense || faculty ? <StatusBadge status={item.status} /> :
                <PersonalBadge outcome={item.outcome} invitation={item.kind === 'invitation'} positive={item.kind === 'adviser' ? 'Endorsed' : item.kind === 'invitation' ? 'Accepted' : 'Approved'} />}</div>
              <div className="ml-auto grid grid-cols-[7.5rem_2.25rem] items-center gap-1 font-semibold text-brandNavy">
                <button type="button" aria-haspopup="dialog" className={`${actionable ? 'rk-btn-primary' : 'rk-btn-secondary'} rk-btn-sm min-h-9`}
                  onClick={() => setSelection(key)}>
                  {actionable ? <><FilePenLine size={15} /> Review</> : <><Eye size={15} /> View Details</>}
                  <span className="sr-only"> for {item.title}</span>
                </button>
                {item.token && (item.outcome === 'Approved' || item.outcome === 'Declined') &&
                  <ReviewMenu title={item.title} token={item.token} archived={archived} />}
              </div>
            </li>;
          })}</ul>
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-brandBorder px-5 py-3 text-xs text-mutedSlate">
            <label className="mr-auto">Rows per page <select className={`${control} w-auto pr-8`} value={size}
              onChange={e => { setSize(Number(e.target.value)); setPage(1); }}>
              {[10, 25, 50].map(n => <option key={n}>{n}</option>)}
            </select></label>
            <span aria-live="polite">Page {current} of {pages}</span>
            <button className="rk-btn-secondary rk-btn-sm" disabled={current === 1} onClick={() => setPage(current - 1)}>Previous</button>
            <button className="rk-btn-secondary rk-btn-sm" disabled={current === pages} onClick={() => setPage(current + 1)}>Next</button>
          </div>
        </>}
      {selected && <Fragment key={selection}>{children(selected, () => setSelection(''))}</Fragment>}
    </Panel>
  );
}

export function PersonalBadge({ outcome, positive = 'Approved', invitation }: { outcome: Outcome; positive?: string; invitation?: boolean }) {
  return <QueueBadge label={outcome === 'Waiting' ? 'No action required' : outcome === 'Needs Review'
    ? (invitation ? 'Needs Response' : outcome) : (outcome === 'Approved' ? positive : outcome)}
    tone={outcome === 'Approved' ? 'success' : outcome === 'Declined' ? 'danger' : outcome === 'Needs Review' ? 'gold' : 'neutral'} />;
}

export function QueueBadge({ label, tone = 'neutral' }: {
  label: string; tone?: 'neutral' | 'gold' | 'success' | 'danger' | 'navy';
}) {
  const tones = {
    neutral: 'bg-brandSurface text-slate-700 ring-brandBorder',
    gold: 'bg-brandGold/15 text-[#7c4a08] ring-brandGold/40',
    success: 'bg-success/10 text-[#0c5c3f] ring-success/30',
    danger: 'bg-danger/10 text-[#9c2b2b] ring-danger/30',
    navy: 'bg-brandNavy-50 text-brandNavy ring-brandNavy/20',
  };
  return <span className={`rk-badge ring-1 ${tones[tone]}`}>{label}</span>;
}
