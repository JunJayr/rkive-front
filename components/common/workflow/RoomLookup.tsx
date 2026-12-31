'use client';

import { useState } from 'react';
import { useGetVenuesQuery } from '@/redux/features/authApiSlice';
import { localDay } from './schedule';

export default function RoomLookup({ initialDate }: { initialDate: string }) {
  const [date, setDate] = useState(initialDate || localDay(new Date()));
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('10:00');
  const valid = Boolean(date && start && end && end > start);
  const rooms = useGetVenuesQuery({ date, start_time: start, end_time: end }, {
    skip: !valid, refetchOnMountOrArgChange: true, pollingInterval: 60000,
  });
  return <section className="rk-card space-y-4 p-4 text-sm print:hidden" aria-label="Room availability">
    <div className="flex flex-wrap items-end gap-3">
      <label><span className="rk-label">Date</span><input className="rk-input" type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      <label><span className="rk-label">From</span><input className="rk-input" type="time" value={start} onChange={e => setStart(e.target.value)} /></label>
      <label><span className="rk-label">Until</span><input className="rk-input" type="time" value={end} onChange={e => setEnd(e.target.value)} /></label>
      {valid && <button className="rk-btn-secondary" disabled={rooms.isFetching} onClick={() => rooms.refetch()}>Refresh</button>}
    </div>
    <div aria-live="polite">
      {!valid ? 'Choose a date and an end time after the start.'
        : rooms.isError ? 'Could not check room availability.'
        : !rooms.currentData ? 'Checking rooms…'
        : !rooms.currentData.length ? 'No registered rooms yet.'
        : <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{rooms.currentData.map(room =>
          <li key={room.id} className="flex items-center justify-between gap-2 rounded-lg border border-brandBorder p-3">
            <div className="min-w-0 break-words"><strong className="text-brandNavy">{room.name}</strong>
              <p className="text-xs text-mutedSlate">{room.capacity} seats</p></div>
            <span className={`text-xs font-semibold ${room.active && !room.busy ? 'text-emerald-700' : 'text-amber-800'}`}>
              {!room.active ? 'Closed' : room.busy ? 'Busy' : 'Available'}
            </span>
          </li>)}</ul>}
    </div>
    <p className="text-xs text-mutedSlate">Campus local time. Checking a room does not reserve it.</p>
  </section>;
}
