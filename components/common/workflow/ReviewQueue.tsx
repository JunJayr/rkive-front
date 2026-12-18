'use client';

import { useState, type ReactNode } from 'react';
import { ActionSpinner, EmptyState, Notice } from '@/components/common/Feedback';
import type { PersonalReview } from '@/redux/features/authApiSlice';
import Panel from './Panel';
import { formatDateTime } from './errors';
import { filterReviews, tabs, type Outcome, type ReviewItem, type Tab } from './reviewFilters';

export type ReviewQueueMessage = { tone: 'success' | 'error'; text: string } | null;

export default function ReviewQueue<T extends ReviewItem>({
  title, icon, description, items, loading, failed, onRetry, message, children,
}: {
  title: string; icon: ReactNode; description: string; items: T[];
  loading: boolean; failed: boolean; onRetry: () => void; message: ReviewQueueMessage;
  children: (item: T) => ReactNode;
}) {
  const [tab, setTab] = useState<Tab>('Needs Review');
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [newest, setNewest] = useState(true);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const departments = Array.from(new Set(items.map(item => item.department).filter(Boolean))).sort();
  const { counts, pages, current, rows } = filterReviews(items, tab, search, department, newest, page, size);
  const only = items.length ? items[0].kind : undefined;
  const context = only && items.every(item => item.kind === only) ? only : '';
  const labels = {
    'Needs Review': context === 'invitation' ? 'Needs Response' : 'Needs Review',
    Approved: context === 'invitation' ? 'Accepted' : context === 'adviser' ? 'Endorsed' : 'Approved',
    Declined: 'Declined', 'All Submissions': 'All Submissions',
  };
  const filtered = Boolean(search.trim() || department);
  const control = 'min-w-0 rounded-lg border-brandBorder bg-white text-sm text-brandNavy focus:border-brandGold focus:ring-brandGold';
  return (
    <Panel title={<span className="flex items-center gap-2">{icon}{title}</span>}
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
      <div className="grid gap-2 border-b border-brandBorder bg-brandSurface/50 px-5 py-3 sm:grid-cols-[2fr_1fr_auto] sm:px-6">
        <input type="search" className={control} placeholder="Search by name, email or research title"
          aria-label="Search by name, email or research title" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
        <select className={control} aria-label="Department" value={department} onChange={e => { setDepartment(e.target.value); setPage(1); }}>
          <option value="">All departments</option>
          {departments.map(name => <option key={name}>{name}</option>)}
        </select>
        <select className={control} aria-label="Sort by date" value={newest ? 'new' : 'old'}
          onChange={e => { setNewest(e.target.value === 'new'); setPage(1); }}>
          <option value="new">Newest first</option><option value="old">Oldest first</option>
        </select>
      </div>
      {message && <p role="status" className={`px-5 py-3 text-xs font-semibold ${message.tone === 'error'
        ? 'bg-danger/10 text-[#9c2b2b]' : 'bg-success/10 text-[#0c5c3f]'}`}>{message.text}</p>}
      {failed ? <div className="p-4"><Notice title="This review queue could not be loaded" tone="error" onRetry={onRetry} /></div>
        : loading ? <div className="p-5"><ActionSpinner label="Loading review queue" /></div>
        : !rows.length ? <div className="p-5">
          <EmptyState title={filtered ? 'No matching submissions' : tab === 'Needs Review' ? 'You’re all caught up'
            : tab === 'All Submissions' ? 'No submissions yet' : `No ${labels[tab].toLowerCase()} submissions`}
            description={filtered ? 'Try a different name, email, title or department.'
              : tab === 'Needs Review' ? `New ${title.toLowerCase()} tasks and resubmissions will appear here.`
              : tab === 'Declined' ? 'Your declines and requests for revision will appear here with their reasons.'
              : 'Submissions and your decisions will appear here as they are recorded.'} />
        </div> : <>
          <ul className="divide-y divide-brandBorder">{rows.map(children)}</ul>
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-brandBorder px-5 py-3 text-xs text-mutedSlate">
            <label className="mr-auto">Rows per page <select className={control} value={size}
              onChange={e => { setSize(Number(e.target.value)); setPage(1); }}>
              {[10, 25, 50].map(n => <option key={n}>{n}</option>)}
            </select></label>
            <span aria-live="polite">Page {current} of {pages}</span>
            <button className="rk-btn-secondary rk-btn-sm" disabled={current === 1} onClick={() => setPage(current - 1)}>Previous</button>
            <button className="rk-btn-secondary rk-btn-sm" disabled={current === pages} onClick={() => setPage(current + 1)}>Next</button>
          </div>
        </>}
    </Panel>
  );
}

export function ReviewDetails({ actionable, children }: { actionable: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <div className="mt-3">
    <button type="button" aria-expanded={open} className={`${actionable ? 'rk-btn-primary' : 'rk-btn-secondary'} rk-btn-sm`}
      onClick={() => setOpen(!open)}>{open ? 'Close' : actionable ? 'Review' : 'View Details'}</button>
    {open && <div className="mt-3 space-y-3 rounded-xl border border-brandBorder bg-brandSurface/60 p-4">{children}</div>}
  </div>;
}

export function DecisionHistory({ reviews, endorsement }: { reviews?: PersonalReview[]; endorsement?: boolean }) {
  if (!reviews?.length) return null;
  return <div className="space-y-1 text-xs text-mutedSlate"><strong>Your decision history</strong>
    {reviews.map((review, index) => <p key={index} className="whitespace-pre-wrap">
      {formatDateTime(review.date)} · {review.decision === 'approved' ? (endorsement ? 'Endorsed' : 'Approved')
        : review.decision === 'revision_required' ? 'Revision requested' : 'Declined'}
      {review.reason && ` — ${review.reason}`}
    </p>)}
  </div>;
}

export function PersonalBadge({ outcome, positive = 'Approved' }: { outcome: Outcome; positive?: string }) {
  return <QueueBadge label={outcome === 'Waiting' ? 'No action required' : outcome === 'Needs Review'
    ? outcome : `You: ${outcome === 'Approved' ? positive : outcome}`}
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
