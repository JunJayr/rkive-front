'use client';

import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import {
  useCheckScheduleMutation, useRescheduleMutation, useAuthorizeReissueMutation, useGetVenuesQuery,
  type DefenseSchedule, type ScheduleInput,
} from '@/redux/features/authApiSlice';
import { workflowErrorText } from './errors';
import { defenseDate, defenseTime, scheduleSummary, scheduleWarning } from './schedule';
export { scheduleSummary } from './schedule';

export const emptySchedule: ScheduleInput = { date: '', start_time: '', venue_or_link: '' };

export function useScheduleCheck(id: number, values: ScheduleInput, enabled: boolean) {
  const [check] = useCheckScheduleMutation();
  const [result, setResult] = useState<{ values: ScheduleInput; message: string }>();
  const invalid = scheduleWarning(values);
  useEffect(() => {
    if (!enabled || invalid) return;
    let active = true;
    setResult(undefined);
    const timer = setTimeout(async () => {
      try {
        const { conflicts } = await check({ applicationID: id, schedule: values }).unwrap();
        if (active) setResult({ values, message: conflicts.length ? `Schedule conflict: ${conflicts.join('; ')}` : '' });
      } catch (error) {
        if (active) setResult({ values, message: workflowErrorText(error) });
      }
    }, 350);
    return () => { clearTimeout(timer); active = false; };
  }, [id, values, invalid, enabled, check]);
  return invalid || (result?.values === values ? result.message : 'Checking availability…');
}

export function ScheduleFields({ application, value, change, warning }: {
  application: number;
  value: ScheduleInput; change: (next: ScheduleInput) => void; warning: string;
}) {
  const timed = value.date && value.start_time && (!value.end_time || value.end_time > value.start_time);
  const venues = useGetVenuesQuery(timed ? { application, date: value.date, start_time: value.start_time,
    end_time: value.end_time || undefined } : undefined, { refetchOnMountOrArgChange: true });
  return <div className="grid gap-3 sm:grid-cols-2">
    <label><span className="rk-label">End time (optional)</span>
      <input type="time" className="rk-input" value={value.end_time ?? ''}
        onChange={e => change({ ...value, end_time: e.target.value })} />
    </label>
    <label><span className="rk-label">Registered rooms</span>
      <select className="rk-input" value="" onChange={e => change({ ...value, venue_or_link: e.target.value })}>
        <option value="" disabled>{venues.isFetching ? 'Checking rooms…' : 'Choose a room'}</option>
        {venues.currentData?.map(room => <option key={room.id} value={room.name} disabled={!room.active || room.busy}>
          {room.name} · {room.capacity} seats{!room.active ? ' · Closed' : room.busy ? ' · Busy' : timed ? ' · Available' : ''}
        </option>)}
      </select>
    </label>
    {([['date', 'Defense date', 'date'], ['start_time', 'Start time', 'time'],
      ['venue_or_link', 'Venue or meeting link', 'text']] as const).map(([key, label, type]) =>
      <label key={key} className={type === 'text' ? 'sm:col-span-2' : '-order-1'}><span className="rk-label">{label}</span>
        <span className="relative block">
          <input className={`rk-input ${type === 'text' ? '' : 'peer [&:not(:focus)]:!text-transparent'}`}
            type={type} required maxLength={255} value={value[key]}
            placeholder={type === 'text' ? 'Room or meeting URL' : undefined}
            onChange={e => change({ ...value, [key]: e.target.value })} />
          {type !== 'text' && (
            <span aria-hidden="true" className={`pointer-events-none absolute inset-y-0 left-3 right-9 flex items-center text-sm peer-focus:hidden ${value[key] ? 'text-ink' : 'text-mutedSlate'}`}>
              {type === 'date' ? defenseDate(value[key]) || 'Select date' : defenseTime(value[key]) || `Select ${label.toLowerCase()}`}
            </span>
          )}
        </span>
      </label>)}
    <div role="status" className="space-y-1 break-words text-sm sm:col-span-2">
      {venues.isError && <p className="text-amber-900">Room list unavailable. Enter a room or link directly.</p>}
      {!value.end_time && <p className="text-mutedSlate">Add an end time to reserve the full interval. Otherwise only the start is reserved.</p>}
      {value.date && value.start_time && <p className="font-semibold text-brandNavy">{scheduleSummary(value)}</p>}
      {warning && <p className="text-amber-900">{warning}</p>}
    </div>
  </div>;
}

export function ScheduleActions({ schedule, confirmChange, onClose, hideEditButton }: {
  schedule: DefenseSchedule; confirmChange?: boolean; onClose?: () => void; hideEditButton?: boolean;
}) {
  const [editing, setEditing] = useState(Boolean(onClose));
  const close = () => onClose ? onClose() : setEditing(false);
  const [values, setValues] = useState<ScheduleInput>(() => ({
    date: schedule.date, start_time: schedule.start_time, end_time: schedule.end_time, venue_or_link: schedule.venue_or_link,
  }));
  const [reason, setReason] = useState('');
  const [move, moving] = useRescheduleMutation();
  const [authorize, authorizing] = useAuthorizeReissueMutation();
  const warning = useScheduleCheck(schedule.application_id, values, editing);
  const error = moving.error || authorizing.error;
  return <div className="mt-2 space-y-2 text-sm">
    {schedule.can_authorize && <button type="button" className="rk-btn-secondary" disabled={authorizing.isLoading}
      onClick={() => { if (window.confirm(`Authorize reuse of recorded signatures for the revised PDF: ${scheduleSummary(schedule)}?`)) void authorize(schedule.schedule_id); }}>
      Authorize revised signed PDF
    </button>}
    {schedule.can_reschedule && (editing || !hideEditButton) && (!editing ? <button type="button" className="rk-btn-secondary rk-btn-sm" onClick={() => {
      setValues({ date: schedule.date, start_time: schedule.start_time, end_time: schedule.end_time, venue_or_link: schedule.venue_or_link });
      setReason('');
      moving.reset();
      setEditing(true);
    }}>Edit Schedule</button>
      : <fieldset disabled={moving.isLoading} className="space-y-3">
        <ScheduleFields application={schedule.application_id} value={values} change={setValues} warning={warning} />
        <label className="block"><span className="rk-label">Reason for rescheduling</span>
          <textarea className="rk-textarea" required value={reason} onChange={e => setReason(e.target.value)} /></label>
        {schedule.approval_status === 'approved' && <p>The approving Dean must authorize reissuing the signed PDF.</p>}
        <div className="flex flex-wrap gap-2">
        <button type="button" className="rk-btn-primary" disabled={!!warning || !reason.trim() || (scheduleSummary(schedule) === scheduleSummary(values) && (schedule.end_time || '') === (values.end_time || ''))}
          onClick={async () => {
            if (confirmChange && !window.confirm(`Reschedule this defense to ${scheduleSummary(values)}?`)) return;
            const result = await move({ applicationID: schedule.application_id, schedule_id: schedule.schedule_id,
              attempt: schedule.attempt, reason, schedule: values });
            if ('data' in result) {
              close();
              toast.success(schedule.approval_status === 'approved'
                ? 'Schedule saved. Awaiting Dean authorization to reissue the PDF.' : 'Schedule saved.');
            }
          }}>Save schedule</button>
        <button type="button" className="rk-btn-secondary" onClick={() => { moving.reset(); close(); }}>Cancel</button>
        </div>
      </fieldset>)}
    {error && <p role="alert" className="text-danger">{workflowErrorText(error)}</p>}
  </div>;
}
