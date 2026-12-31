'use client';

import { useState } from 'react';
import { toast } from 'react-toastify';
import { useAddBlockMutation, useGetBlocksQuery, useRemoveBlockMutation } from '@/redux/features/authApiSlice';
import { defenseTime, localDay } from './schedule';
import { workflowErrorText } from './errors';

export default function Availability() {
  const blocks = useGetBlocksQuery(undefined, { refetchOnMountOrArgChange: true });
  const [add, adding] = useAddBlockMutation();
  const [remove, removing] = useRemoveBlockMutation();
  const [history, setHistory] = useState(false);
  const today = localDay(new Date());
  const rows = blocks.currentData?.filter(b => history || b.date >= today);
  return <div className="space-y-5 text-sm">
    <header>
      <h1 className="rk-page-title">My Availability</h1>
      <p className="mt-1 text-mutedSlate">Block times when you cannot attend a defense. Your other commitments stay private.</p>
    </header>
    <section className="rk-card space-y-4 p-5">
      <form className="flex flex-wrap items-end gap-3" onSubmit={async e => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        try {
          await add({ date: String(data.get('date')), start_time: String(data.get('start')), end_time: String(data.get('end')) }).unwrap();
          form.reset();
          toast.success('Time blocked.');
        } catch (error) { toast.error(workflowErrorText(error)); }
      }}>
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
