'use client';

import { useState } from 'react';
import { ChevronDown, UserCheck, Users } from 'lucide-react';
import type { PendingRegistrationRecord, RegistrationDecision, StudentRegistration } from '@/redux/features/authApiSlice';
import { Notice, StatusBadge } from '@/components/common/Feedback';
import DecisionButtons from './DecisionButtons';
import ReviewQueue, { usePersistedReviewQueue, type ReviewQueueMessage, type ReviewQueueTab } from './ReviewQueue';
import { formatDateTime, workflowErrorText } from './errors';

type Registration = StudentRegistration | PendingRegistrationRecord;
type Props = {
  registrations: Registration[];
  loading: boolean;
  failed: boolean;
  retry: () => void;
  busy: boolean;
  allowClear: boolean;
  decide: (row: Registration, decision: RegistrationDecision, reason: string) => Promise<void>;
};

const labels: Record<string, string> = {
  submitted: 'Pending review', approved: 'Approved', rejected: 'Rejected',
  revision_required: 'Revision requested', draft: 'Draft',
};
const decidedStatuses = ['approved', 'rejected', 'revision_required'];
const columns = 'xl:grid xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_8rem_9rem_8rem] xl:items-center xl:gap-4';
const date = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });

function rowId(row: Registration) {
  return 'pending_id' in row ? `application-${row.pending_id}` : `student-${row.user_id}`;
}

function RegistrationRow({ row, busy, decide, selected, toggle }: {
  row: Registration; selected: boolean; toggle?: () => void;
} & Pick<Props, 'busy' | 'decide'>) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const application = 'pending_id' in row;
  const name = (application ? row.full_name : `${row.first_name ?? ''} ${row.last_name ?? ''}`.trim()) || row.email || 'Student';
  const id = rowId(row);
  const pending = row.status === 'submitted';
  const count = row.proponents.length;
  const submit = async (decision: RegistrationDecision) => {
    if (decision !== 'approved' && !reason.trim()) {
      setError('Enter a reason to reject this registration or request a revision.');
      document.getElementById(`reason-${id}`)?.focus();
      return;
    }
    setError('');
    try {
      await decide(row, decision, reason.trim());
      setOpen(false);
      setReason('');
    } catch (err) {
      setError(workflowErrorText(err));
    }
  };
  return (
    <li className="[overflow-wrap:anywhere]">
      <div className={`${columns} flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 text-xs text-slate-600 sm:px-6`}>
        <div className="flex w-full min-w-0 items-center gap-3">
          {toggle && <input type="checkbox" checked={selected} onChange={toggle}
            aria-label={`Select ${name}, ${formatDateTime(row.submitted_at)}`}
            className="h-4 w-4 shrink-0 cursor-pointer accent-brandNavy" />}
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brandNavy-50 font-bold uppercase text-brandNavy" aria-hidden>
            {name.split(/\s+/).slice(0, 2).map(part => part[0]).join('')}
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-ink">{name}</h3>
            <p className="mt-0.5">{row.email}</p>
          </div>
        </div>
        <div>
          <p className="font-semibold text-ink">{row.department}</p>
          <p className="mt-1 flex items-center gap-1"><Users size={13} aria-hidden /> {count} {count === 1 ? 'proponent' : 'proponents'}</p>
        </div>
        <div><span className="xl:sr-only">Submitted </span>{row.submitted_at ? date.format(new Date(row.submitted_at)) : '-'}</div>
        <div><StatusBadge status={row.status} label={labels[row.status]} /></div>
        <button type="button" className={`${pending ? 'rk-btn-primary' : 'rk-btn-secondary'} rk-btn-sm ml-auto min-h-10 xl:min-h-8`}
          aria-expanded={open} aria-controls={`details-${id}`} onClick={() => setOpen(!open)}>
          {open ? 'Close' : pending ? 'Review' : 'View details'}<span className="sr-only"> for {name}</span>
          <ChevronDown size={15} className={open ? 'rotate-180' : ''} aria-hidden />
        </button>
      </div>
      <div id={`details-${id}`} hidden={!open}>{open && <div className="space-y-4 border-t border-brandBorder bg-brandSurface/60 px-5 py-4 sm:px-6">
        <dl className="grid gap-3 text-xs text-slate-600 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ['Registration', application ? 'New account' : 'Existing student'],
            ['Adviser', row.adviser_name || 'You'],
            ['Submitted', formatDateTime(row.submitted_at)],
            ['Reviewed', pending ? 'Awaiting review' : formatDateTime(application ? row.reviewed_at : row.approved_at)],
          ].map(([label, value]) => <div key={label}><dt className="mb-1 font-bold text-ink">{label}</dt><dd>{value}</dd></div>)}
        </dl>
        {count > 0 && <div>
          <h4 className="mb-2 text-sm font-bold text-ink">Research proponents</h4>
          <ul className="divide-y divide-brandBorder rounded-lg border border-brandBorder bg-white">
            {row.proponents.map((person, index) => (
              <li key={index} className="grid gap-1 px-4 py-3 text-xs text-slate-600 md:grid-cols-[1fr_1fr_1.3fr] md:gap-4">
                <span className="font-bold text-ink">{person.name} {person.is_lead && <span className="rk-badge rk-badge--gold ml-1">Lead</span>}</span>
                <span>{person.student_number && `Student no. ${person.student_number}`}</span>
                <span>{person.email}</span>
              </li>
            ))}
          </ul>
        </div>}
        {row.reason && <p className="whitespace-pre-wrap text-sm"><strong>Decision reason: </strong>{row.reason}</p>}
        {pending && <div className="space-y-3">
          {application && <p className="text-xs text-slate-600">Approval creates the student&apos;s login account.</p>}
          <div>
            <label htmlFor={`reason-${id}`} className="rk-label">Reason for rejection or revision</label>
            <textarea id={`reason-${id}`} rows={2} value={reason} onChange={e => setReason(e.target.value)}
              placeholder="Tell the student what needs to change." className="rk-textarea" />
          </div>
          {error && <Notice tone="error" title={error} />}
          <DecisionButtons busy={busy} onDecide={submit} />
        </div>}
      </div>}</div>
    </li>
  );
}

export default function RegistrationInbox({ registrations, loading, failed, retry, busy, allowClear, decide }: Props) {
  const [filter, setFilter] = useState<ReviewQueueTab>('Queue');
  const [localMessage, setLocalMessage] = useState<ReviewQueueMessage>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const queue = usePersistedReviewQueue('student_registrations');

  const pending = registrations.filter(row => row.status === 'submitted');
  const decided = registrations.filter(row => decidedStatuses.includes(row.status));
  const reviewed = decided.filter(row => !row.review_key || !queue.isCleared(row.review_key));
  const archived = decided.filter(row => row.review_key && queue.isCleared(row.review_key));
  const groups: Record<ReviewQueueTab, Registration[]> = {
    Queue: [...pending, ...reviewed],
    Pending: pending,
    Reviewed: reviewed,
    Cleared: archived,
  };
  const rows = groups[filter];
  const clearableKeys = reviewed.map(row => row.review_key).filter((key): key is string => Boolean(key));
  const chosen = archived
    .map(row => row.review_key)
    .filter((key): key is string => Boolean(key))
    .filter(key => selected.includes(key));
  const counts = {
    Queue: groups.Queue.length, Pending: pending.length,
    Reviewed: reviewed.length, Cleared: archived.length,
  };

  const review: Props['decide'] = async (row, decision, reason) => {
    await decide(row, decision, reason);
    setLocalMessage({
      tone: 'success',
      text: decision === 'approved' && 'pending_id' in row
        ? 'Registration approved. The student can now sign in.'
        : decision === 'revision_required' ? 'Revision requested.' : `Registration ${decision}.`,
    });
  };

  return (
    <ReviewQueue
      title="Student registrations"
      icon={<UserCheck size={18} aria-hidden />}
      description="Open a registration to check the research group and review its details."
      ariaLabel="Student registrations"
      counts={counts}
      activeTab={filter}
      onTabChange={(tab) => { setFilter(tab); setSelected([]); setLocalMessage(null); queue.setMessage(null); }}
      onClearReviewed={allowClear ? () => void queue.clear(clearableKeys) : undefined}
      onRestoreSelected={allowClear ? () => void queue.restore(chosen) : undefined}
      selectedCount={chosen.length}
      clearBusy={queue.busy || busy}
      clearDisabled={failed || busy || !clearableKeys.length}
      loading={loading || (allowClear && queue.loading)}
      failed={failed || (allowClear && queue.failed)}
      onRetry={() => { retry(); if (allowClear) void queue.retry(); }}
      message={queue.message ?? localMessage}
      emptyTitle={
        filter === 'Queue' ? 'Your registration queue is empty'
          : filter === 'Cleared' ? 'No cleared registrations'
            : filter === 'Reviewed' ? 'No reviewed registrations'
              : 'No pending registrations'
      }
      emptyDescription={
        filter === 'Cleared' ? 'Registrations you clear after reviewing appear here and can be restored at any time.'
          : filter === 'Reviewed' ? 'Your registration decisions will appear here.'
            : 'New submissions and revisions will appear here for review.'
      }
    >
      {rows.length > 0 && (
        <ul className="divide-y divide-brandBorder">
          {rows.map(row => {
            const key = row.review_key ?? '';
            return <RegistrationRow key={`${rowId(row)}:${row.attempts ?? ''}:${row.status}`} row={row} busy={busy} decide={review}
              selected={Boolean(key) && selected.includes(key)}
              toggle={filter === 'Cleared' && key ? () => setSelected(prev =>
                prev.includes(key) ? prev.filter(item => item !== key) : [...prev, key]) : undefined} />;
          })}
        </ul>
      )}
    </ReviewQueue>
  );
}
