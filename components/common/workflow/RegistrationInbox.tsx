'use client';

import { useEffect, useState } from 'react';
import { Archive, ChevronDown, Trash2, UserCheck, Users } from 'lucide-react';
import type { PendingRegistrationRecord, RegistrationDecision, StudentRegistration } from '@/redux/features/authApiSlice';
import { ActionSpinner, EmptyState, Notice, StatusBadge } from '@/components/common/Feedback';
import DecisionButtons from './DecisionButtons';
import Panel from './Panel';
import { formatDateTime, workflowErrorText } from './errors';

type Registration = StudentRegistration | PendingRegistrationRecord;
type Filter = 'Queue' | 'Pending' | 'Reviewed' | 'Cleared';
type Props = {
  registrations: Registration[];
  loading: boolean;
  failed: boolean;
  retry: () => void;
  busy: boolean;
  allowClear: boolean;
  decide: (row: Registration, decision: RegistrationDecision, reason: string) => Promise<void>;
};

const labels = {
  submitted: 'Pending review', approved: 'Approved', rejected: 'Rejected',
  revision_required: 'Revision requested', draft: 'Draft',
};
const columns = 'xl:grid xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_8rem_9rem_8rem] xl:items-center xl:gap-4';
const date = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });

function rowId(row: Registration) {
  return 'pending_id' in row ? `application-${row.pending_id}` : `student-${row.user_id}`;
}

// A cleared decision applies only to that attempt. Returning an application
// for corrections must never hide the student's next submission.
function decisionKey(row: Registration) {
  return 'pending_id' in row && row.adviser_id &&
    ['approved', 'rejected', 'revision_required'].includes(row.status)
    ? `${row.pending_id}:${row.attempts}:${row.reviewed_at ?? row.submitted_at}` : null;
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
        <div><span className="xl:sr-only">Submitted </span>{row.submitted_at ? date.format(new Date(row.submitted_at)) : '—'}</div>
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
          {application && <p className="text-xs text-slate-600">Approval creates the student’s login account.</p>}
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
  const [filter, setFilter] = useState<Filter>('Queue');
  const [message, setMessage] = useState('');
  const [storageError, setStorageError] = useState(false);
  const adviser = registrations.find(row => 'pending_id' in row)?.adviser_id;
  const storageKey = adviser ? `rkive:review-queue:${adviser}` : '';
  const [cleared, setCleared] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    const load = () => {
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
        setCleared(Array.isArray(saved) ? saved : []);
        setSelected([]);
      } catch { setCleared([]); }
    };
    if (!storageKey) return;
    load();
    const sync = (event: StorageEvent) => { if (!event.key || event.key === storageKey) load(); };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [storageKey]);

  const pending = registrations.filter(row => row.status === 'submitted');
  const reviewed: Registration[] = [];
  const archived: Registration[] = [];
  for (const row of registrations) {
    const key = decisionKey(row);
    if (key && !cleared.includes(`removed:${key}`)) (cleared.includes(key) ? archived : reviewed).push(row);
  }
  const groups = { Queue: [...pending, ...reviewed], Pending: pending, Reviewed: reviewed, Cleared: archived };
  const rows = groups[filter];
  const saveQueue = (keys: string[], text: string, tab: Filter) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(keys));
      setCleared(keys);
      setSelected([]);
      setStorageError(false);
      setFilter(tab);
      setMessage(text);
    } catch { setStorageError(true); }
  };
  const clear = () => {
    const keys = reviewed.map(decisionKey).filter((key): key is string => !!key);
    saveQueue([...cleared, ...keys], 'Reviewed registrations moved to Cleared in this browser. Academic records are unchanged.', 'Queue');
  };
  const chosen = archived.map(decisionKey).filter((key): key is string => !!key && selected.includes(key));
  const remove = () => {
    if (!chosen.length || !window.confirm(`Delete ${chosen.length} selected ${chosen.length === 1 ? 'entry' : 'entries'} from this browser’s review queue? Student accounts, groups and academic records will stay unchanged.`)) return;
    saveQueue(cleared.map(key => chosen.includes(key) ? `removed:${key}` : key),
      'Selected entries removed from this browser’s review queue.', 'Cleared');
  };
  const review: Props['decide'] = async (row, decision, reason) => {
    await decide(row, decision, reason);
    setMessage(decision === 'approved' && 'pending_id' in row ? 'Registration approved. The student can now sign in.'
      : decision === 'revision_required' ? 'Revision requested.' : `Registration ${decision}.`);
  };
  return (
    <Panel title={<span className="flex items-center gap-2"><UserCheck size={18} aria-hidden /> Student registrations</span>}
      ariaLabel="Student registrations" padded={false}
      description="Open a registration to check the research group and review its details."
      actions={allowClear && (filter === 'Cleared' ?
        <button type="button" className="rk-btn-danger-outline rk-btn-sm" disabled={!chosen.length || busy || failed} onClick={remove}>
          <Trash2 size={15} aria-hidden /> Delete selected ({chosen.length})
        </button> :
        <button type="button" className="rk-btn-secondary rk-btn-sm" disabled={!reviewed.length || busy || failed || filter === 'Pending'}
          onClick={clear}><Archive size={15} aria-hidden /> Clear reviewed{reviewed.length > 0 && ` (${reviewed.length})`}</button>)}>
      {allowClear && <div className="grid grid-cols-2 gap-x-4 border-b border-brandBorder px-5 sm:flex sm:gap-x-5 sm:px-6" role="group" aria-label="Filter registrations">
        {(['Queue', 'Pending', 'Reviewed', 'Cleared'] as const).map(tab => (
          <button key={tab} type="button" aria-pressed={tab === filter}
            onClick={() => { setFilter(tab); setSelected([]); setMessage(''); }}
            className={`flex min-h-11 items-center justify-between gap-1 border-b-2 py-2 text-xs font-bold sm:gap-2 ${tab === filter ? 'border-brandGold text-brandNavy' : 'border-transparent text-slate-600 hover:text-brandNavy'}`}>
            {tab}<span className={`rounded-full px-2 py-0.5 ${tab === filter ? 'bg-brandNavy text-white' : 'bg-brandSurface'}`}>{groups[tab].length}</span>
          </button>
        ))}
      </div>}
      {failed && <div className="p-4"><Notice title="Some registrations could not be loaded" tone="error" onRetry={retry} /></div>}
      {storageError && <div className="p-4"><Notice title="Allow browser storage to update your review queue." tone="error" /></div>}
      {message && <p role="status" className="bg-success/10 px-5 py-3 text-xs font-semibold text-[#0c5c3f] sm:px-6">{message}</p>}
      {loading ? <div className="p-5"><ActionSpinner label="Loading registrations" /></div> : rows.length ? <>
        <div aria-hidden className={`${columns} hidden border-b border-brandBorder bg-brandSurface px-6 py-3 text-[11px] font-bold uppercase tracking-wide text-slate-600`}>
          <span>Student</span><span>Department</span><span>Submitted</span><span>Status</span><span className="text-right">Action</span>
        </div>
        <ul className="divide-y divide-brandBorder">
          {rows.map(row => {
            const key = decisionKey(row);
            return <RegistrationRow key={`${rowId(row)}:${row.attempts}:${row.status}`} row={row} busy={busy} decide={review}
              selected={!!key && selected.includes(key)}
              toggle={filter === 'Cleared' && key ? () => setSelected(prev =>
                prev.includes(key) ? prev.filter(item => item !== key) : [...prev, key]) : undefined} />;
          })}
        </ul>
      </> : !failed && <div className="p-4">
        <EmptyState title={filter === 'Queue' ? 'Your registration queue is empty' : `No ${filter.toLowerCase()} registrations`}
          description={filter === 'Cleared' ? 'Registrations cleared in this browser will appear here.' :
            filter === 'Reviewed' ? 'Your registration decisions will appear here.' : 'New submissions and revisions will appear here for review.'} />
      </div>}
    </Panel>
  );
}
