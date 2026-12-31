'use client';

import { useState } from 'react';
import { CalendarClock, MapPin } from 'lucide-react';
import { toast } from 'react-toastify';
import {
  useAddBlockMutation, useGetBlocksQuery, useGetVenuesQuery, useRemoveBlockMutation,
  useSaveVenueMutation, type Venue,
} from '@/redux/features/authApiSlice';
import { defenseTime, localDay } from './schedule';
import { workflowErrorText } from './errors';

const refresh = { refetchOnMountOrArgChange: true };
const heading = 'flex items-center gap-2 text-base font-bold text-brandNavy';

function RoomRow({ room }: { room: Venue }) {
  const [save, result] = useSaveVenueMutation();
  const [capacity, setCapacity] = useState(String(room.capacity));
  async function update(changes: { active: boolean } | { capacity: number }) {
    try {
      await save({ id: room.id, ...changes }).unwrap();
      toast.success('Venue updated.');
    } catch (error) { toast.error(workflowErrorText(error)); }
  }
  return <form className="flex flex-wrap items-center gap-3 py-3" onSubmit={e => {
    e.preventDefault();
    void update({ capacity: Number(capacity) });
  }}>
    <div className="min-w-0 flex-1 basis-40">
      <p className="break-words font-semibold text-brandNavy">{room.name}</p>
      <p className="text-xs text-mutedSlate">{room.active ? 'Open for bookings' : 'Closed'}</p>
    </div>
    <label className="flex items-center gap-2 text-mutedSlate">Seats
      <input className="rk-input !w-24" aria-label={`Capacity of ${room.name}`} type="number" min={1} max={100000}
        required value={capacity} onChange={e => setCapacity(e.target.value)} />
    </label>
    {Number(capacity) !== room.capacity && <button className="rk-btn-primary" disabled={result.isLoading}>Save</button>}
    <button type="button" className="rk-btn-secondary" disabled={result.isLoading}
      onClick={() => { if (window.confirm(`${room.active ? 'Close' : 'Reopen'} ${room.name} for bookings?`)) void update({ active: !room.active }); }}>
      {room.active ? 'Close room' : 'Reopen'}
    </button>
  </form>;
}

export default function Availability({ rooms = false }: { rooms?: boolean }) {
  const venues = useGetVenuesQuery(undefined, { ...refresh, skip: !rooms });
  const blocks = useGetBlocksQuery(undefined, refresh);
  const [save, saving] = useSaveVenueMutation();
  const [add, adding] = useAddBlockMutation();
  const [remove, removing] = useRemoveBlockMutation();
  const [history, setHistory] = useState(false);
  const today = localDay(new Date());
  const rows = blocks.currentData?.filter(b => history || b.date >= today);
  return <div className="space-y-5 text-sm">
    <header>
      <h1 className="rk-page-title">{rooms ? 'Defense Venues' : 'My Availability'}</h1>
      <p className="mt-1 text-mutedSlate">{rooms
        ? 'Register rooms, update seating capacity and block time for closures.'
        : 'Block times when you cannot attend a defense. Your other commitments stay private.'}</p>
    </header>
    {rooms && <section className="rk-card space-y-4 p-5">
      <h2 className={heading}><MapPin size={18} />Registered rooms</h2>
      <form className="flex flex-wrap items-end gap-3" onSubmit={async e => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        try {
          await save({ name: String(data.get('name')), capacity: Number(data.get('capacity')) }).unwrap();
          form.reset();
          toast.success('Room registered.');
        } catch (error) { toast.error(workflowErrorText(error)); }
      }}>
        <label className="min-w-0 flex-1 basis-48"><span className="rk-label">Room name</span>
          <input className="rk-input" name="name" required maxLength={120} placeholder="e.g. IT Laboratory 2" />
        </label>
        <label className="w-32"><span className="rk-label">Capacity</span>
          <input className="rk-input" name="capacity" required type="number" min={1} max={100000} />
        </label>
        <button className="rk-btn-primary" disabled={saving.isLoading}>Add room</button>
      </form>
      {venues.isError ? <button className="rk-link" onClick={() => venues.refetch()}>Retry loading rooms</button>
        : !venues.currentData?.length ? <p className="text-mutedSlate">{venues.isLoading ? 'Loading rooms…' : 'No rooms registered yet.'}</p>
        : <div className="divide-y divide-brandBorder border-t border-brandBorder">
          {venues.currentData.map(room => <RoomRow key={`${room.id}-${room.capacity}`} room={room} />)}
        </div>}
    </section>}
    <section className="rk-card space-y-4 p-5">
      <h2 className={heading}><CalendarClock size={18} />{rooms ? 'Temporary closures' : 'Unavailable times'}</h2>
      <form className="flex flex-wrap items-end gap-3" onSubmit={async e => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        try {
          await add({ date: String(data.get('date')), start_time: String(data.get('start')), end_time: String(data.get('end')),
            ...(rooms ? { venue: Number(data.get('venue')) } : {}) }).unwrap();
          form.reset();
          toast.success('Time blocked.');
        } catch (error) { toast.error(workflowErrorText(error)); }
      }}>
        {rooms && <label className="min-w-0 flex-1 basis-44"><span className="rk-label">Room</span>
          <select name="venue" className="rk-input" required defaultValue="">
            <option value="" disabled>Select a room</option>
            {venues.currentData?.filter(r => r.active).map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </label>}
        <label><span className="rk-label">Date</span><input className="rk-input" name="date" type="date" min={today} required /></label>
        <label><span className="rk-label">From</span><input className="rk-input" name="start" type="time" required /></label>
        <label><span className="rk-label">Until</span><input className="rk-input" name="end" type="time" required /></label>
        <button className="rk-btn-primary" disabled={adding.isLoading}>Block time</button>
      </form>
      <p className="text-xs text-mutedSlate">Use campus local time. Existing reservations must be moved before you block the same time.</p>
      <label className="flex items-center gap-2"><input type="checkbox" checked={history} onChange={e => setHistory(e.target.checked)} />Include past dates</label>
      {blocks.isError ? <button className="rk-link" onClick={() => blocks.refetch()}>Retry loading blocked times</button>
        : !rows?.length ? <p className="text-mutedSlate">{blocks.isLoading ? 'Loading…' : 'No blocked times for this period.'}</p>
        : <ul className="divide-y divide-brandBorder border-t border-brandBorder">{rows.map(row =>
          <li key={row.id} className="flex flex-wrap items-center gap-3 py-3">
            {rooms && <strong className="min-w-0 break-words text-brandNavy">{venues.currentData?.find(r => r.id === row.venue)?.name || `Room ${row.venue}`}</strong>}
            <time dateTime={row.date}>{new Date(`${row.date}T12:00`).toLocaleDateString('en-US', { dateStyle: 'medium' })}</time>
            <span>{defenseTime(row.start_time)} – {defenseTime(row.end_time)}</span>
            <button className="rk-link ml-auto" disabled={removing.isLoading} onClick={async () => {
              if (!window.confirm('Make this time available again?')) return;
              try { await remove(row.id).unwrap(); toast.success('Block removed.'); }
              catch (error) { toast.error(workflowErrorText(error)); }
            }}>Remove</button>
          </li>)}</ul>}
    </section>
  </div>;
}
