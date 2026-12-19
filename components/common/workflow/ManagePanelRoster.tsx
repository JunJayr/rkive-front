'use client';

import { useState } from 'react';
import { FiChevronDown, FiPlus, FiTrash2 } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useGetRosterGroupsQuery, useUpdateRosterMutation, type RosterGroup } from '@/redux/features/authApiSlice';
import { FacultySelector } from './FacultySelector';

const keyOf = (g: RosterGroup) => `${g.student_id}:${g.nomination_id ?? 'new'}`;
const label = (i: number) => i === 0 ? 'Adviser' : `Panel ${i}${i === 1 ? ' (chair)' : ''}`;

export function RosterEditor({ group, saved, cancel }: {
  group: RosterGroup; saved: (g: RosterGroup) => void; cancel?: () => void;
}) {
  const [ids, setIds] = useState(() => {
    const positions = new Map(group.faculty_roster.map(m => [m.role, String(m.faculty_id)]));
    return Array.from({ length: Math.max(4, group.faculty_roster.length) }, (_, i) =>
      positions.get(i === 0 ? 'adviser' : i === 1 ? 'panel_chair' : `panel${i - 1}`) ?? '');
  });
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [save, { isLoading }] = useUpdateRosterMutation();
  const previous = group.faculty_roster.map(m => m.faculty_id);
  const transfer = Number(ids[0]) !== previous[0];
  const restart = group.status !== 'draft';
  const valid = ids.every(id => id && !group.declined.includes(Number(id))) && new Set(ids).size === ids.length;
  const changed = ids.join(',') !== previous.join(',');
  return <form className="mt-4 space-y-4" onSubmit={async e => {
    e.preventDefault();
    if (!valid || !changed || isLoading) return;
    if (cancel && (restart || transfer) && !window.confirm('Save these panel changes and restart approval? The student will need to resubmit.')) return;
    setError('');
    try {
      const result = await save({
        student_id: group.student_id, nomination_id: group.nomination_id, attempt: group.attempt,
        previous_ids: previous, reason: reason.trim(),
        faculty_roster: ids.map((id, i) => ({
          role: i === 0 ? 'adviser' : i === 1 ? 'panel_chair' : `panel${i - 1}`, faculty_id: Number(id),
        })),
      }).unwrap();
      saved(result);
      toast.success('Roster saved. The student can now submit the nomination.');
    } catch (err) {
      setError((err as { data?: { error?: string } }).data?.error || 'Unable to save this roster.');
    }
  }}>
    <p className="text-sm text-mutedSlate">Choose a chair and at least two members. Eligible faculty from other departments may serve.
      {!group.can_transfer && ' Contact the Department Head to transfer the adviser.'}</p>
    <div className="grid gap-4 md:grid-cols-2">
      {ids.map((id, i) => <div key={i}>
        <label className="rk-label" htmlFor={`roster-${i}`}>{label(i)}</label>
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1"><FacultySelector id={`roster-${i}`} value={id} department={group.department}
            disabled={isLoading || (i === 0 && !group.can_transfer)}
            disabledIds={[...ids.filter((v, n) => v && n !== i), ...group.declined]}
            onChange={value => setIds(old => old.map((v, n) => n === i ? value : v))} /></div>
          {i >= 4 && <button type="button" aria-label={`Remove ${label(i)}`} disabled={isLoading}
            className="p-2 text-danger" onClick={() => setIds(ids.filter((_, n) => n !== i))}><FiTrash2 /></button>}
        </div>
        {group.declined.includes(Number(id)) && <p className="text-xs text-danger">Declined. Choose a replacement.</p>}
      </div>)}
    </div>
    <button type="button" disabled={isLoading} className="rk-btn-secondary rk-btn-sm" onClick={() => setIds([...ids, ''])}>
      <FiPlus /> Add panel member
    </button>
    {restart && <p className="rounded-md bg-warning/10 p-3 text-sm">Saving restarts nomination approval and returns unfinished defenses to draft. The student must resubmit. Completed defenses stay unchanged.</p>}
    <label className="rk-label block">Reason for change {restart || transfer ? '(required)' : '(optional)'}
      <textarea className="rk-input mt-1" maxLength={1000} value={reason} required={restart || transfer} onChange={e => setReason(e.target.value)} />
    </label>
    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    <div className="flex flex-wrap gap-2">
      <button className="rk-btn-primary disabled:opacity-50" disabled={isLoading || !changed || !valid || ((restart || transfer) && !reason.trim())}>
        {isLoading ? 'Saving…' : restart ? 'Save and restart approval' : 'Save roster'}
      </button>
      {cancel && <button type="button" className="rk-btn-secondary" disabled={isLoading} onClick={cancel}>Cancel</button>}
    </div>
  </form>;
}

export default function ManagePanelRoster({ groupKey, onCreated }: { groupKey?: string; onCreated?: (id: number) => void }) {
  const [open, setOpen] = useState(Boolean(groupKey));
  const [selected, setSelected] = useState('');
  const { currentData: groups = [], isFetching, isError, refetch } = useGetRosterGroupsQuery(groupKey ? Number(groupKey.split(':')[0]) : undefined, {
    skip: !open && !groupKey, refetchOnMountOrArgChange: !onCreated,
  });
  const group = groups.find(g => keyOf(g) === (selected || groupKey));
  if (groupKey && !group && !isFetching && !isError) return null;
  return <details open={open} id="manage-roster" className="group rk-card mb-6 p-5" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary className="flex cursor-pointer items-center justify-between font-bold text-brandNavy">
      Manage Panel Roster <FiChevronDown className="group-open:rotate-180" />
    </summary>
    {open && <div className="mt-4">
      {isError ? <button className="rk-link" onClick={() => refetch()}>Unable to load groups. Retry</button> :
        !groups.length ? <p className="text-sm text-mutedSlate">{isFetching ? 'Loading groups…' : 'No eligible research groups assigned.'}</p> :
        groupKey ? <p className="text-sm text-mutedSlate">{group?.student} · {group?.research_title || group?.department}</p> :
        <label className="rk-label">Research group
          <select className="rk-input mt-1" value={selected} onChange={e => setSelected(e.target.value)}>
            <option value="">Select a student or research group</option>
            {groups.map(g => <option key={keyOf(g)} value={keyOf(g)}>
              {g.student} · {g.research_title || g.department} {g.declined.length ? '· Replacement needed' : ''}
            </option>)}
          </select>
        </label>}
      {group && <RosterEditor key={`${keyOf(group)}:${group.attempt}:${group.faculty_roster.map(m => m.faculty_id).join()}`}
        group={group} saved={g => {
          setSelected(keyOf(g));
          if (!group.nomination_id && g.nomination_id) onCreated?.(g.nomination_id);
        }} />}
    </div>}
  </details>;
}
