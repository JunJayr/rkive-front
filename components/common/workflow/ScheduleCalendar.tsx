'use client';

import Link from 'next/link';
import Drawer from './Drawer';
import { useState, useEffect } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, Clock, ExternalLink, MapPin, Pencil } from 'lucide-react';
import { StatusBadge } from '@/components/common/Feedback';
import type { DefenseSchedule } from '@/redux/features/authApiSlice';
import { ScheduleActions } from './DefenseScheduleFields';
import { calendarExport } from './calendarExport';
import RoomLookup from './RoomLookup';
import { defenseStart, defenseTime, isUpcoming, localDay } from './schedule';



function dayLabel(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  });
}

function staffStatus(s: DefenseSchedule) {
  return <StatusBadge status={s.published ? 'confirmed' : 'pending'}
    label={`${s.published ? 'Confirmed' : 'Tentative'}${s.reschedule_reason ? ' · Rescheduled' : ''}`} />;
}

function DefenseCard({ schedule: s, href, staff }: { schedule: DefenseSchedule; href?: string; staff: boolean }) {
  const [editing, setEditing] = useState(false);

  const title = s.research_title || s.group || 'Untitled defense';
  const venue = s.venue_or_link?.trim();
  return (
    <article className="rk-card min-w-0 overflow-hidden text-sm text-ink [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brandBorder bg-brandNavy-50/50 px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <time dateTime={`${s.date}T${s.start_time}`} className="flex items-center gap-2 text-lg font-bold text-brandNavy">
            <Clock size={17} aria-hidden />{defenseTime(s.start_time)}{staff && s.end_time && ` – ${defenseTime(s.end_time)}`}
          </time>
          <span className="font-semibold">{s.stage_label}</span>
        </div>
        {staff ? staffStatus(s) : <StatusBadge status={s.status} label={s.status === 'confirmed' ? 'Confirmed' : s.scheduling_status_label} />}
      </div>
      <div className="space-y-2 px-4 py-4">
        <h4 className="font-sans text-base font-bold leading-snug">
          {href ? <Link className="text-brandNavy underline-offset-4 hover:underline" href={href}>{title}</Link> : title}
        </h4>
        {staff && !s.published && <p className="rounded-lg bg-amber-50 p-3 text-amber-900">
          Reserved time only. Confirmation requires final approval and a valid signed form.
        </p>}
        <p className="flex items-start gap-2">
          <MapPin className="mt-0.5 shrink-0 text-mutedSlate" size={16} aria-hidden />
          {venue && /^https?:\/\//i.test(venue)
            ? <a href={venue} target="_blank" rel="noopener noreferrer" className="rk-link inline-flex items-center gap-1">Open meeting link <ExternalLink size={14} aria-hidden /></a>
            : <span><span className="text-mutedSlate">Venue: </span>{venue || 'To be announced'}</span>}
        </p>
        <p><span className="text-mutedSlate">{s.lead_researcher ? 'Lead researcher' : 'Group'}: </span>{s.lead_researcher || s.group || 'To be announced'}</p>
        {!!s.conflicts?.length && (
          <div className="flex gap-2 rounded-lg bg-danger/10 p-3 text-danger">
            <AlertCircle className="mt-0.5 shrink-0" size={16} aria-hidden />
            <p><strong>Schedule conflict: </strong>{s.conflicts.map(c =>
              `${c.stage_label} · ${c.group} · ${defenseStart(c)}${c.conflicting_panelists.length ? ` (${c.conflicting_panelists.join(', ')})` : ''}`).join('; ')}</p>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-brandBorder pt-3">
          {s.can_reschedule && !editing && <button type="button" className="rk-btn-secondary rk-btn-sm ml-auto"
            onClick={() => setEditing(true)}><Pencil size={14} aria-hidden /> Edit Schedule</button>}
        </div>
        <dl className="mt-3 grid gap-x-4 gap-y-1 sm:grid-cols-[auto_1fr]">
            {[
              ['Department', s.department], ['Adviser', s.adviser], ['Panel chair', s.panel_chair || 'Unassigned'],
              ['Panel members', s.panel_members?.join(' · ') || 'Unassigned'],
              [`Reason for change (revision ${s.revision_number})`, s.reschedule_reason],
            ].map(([label, value]) => value && (
              <div key={label} className="sm:contents">
                <dt className="text-mutedSlate">{label}</dt><dd>{value}</dd>
              </div>
            ))}
          </dl>
        {(s.can_authorize || (s.can_reschedule && editing)) && <ScheduleActions
          key={editing ? 'edit' : 'authorize'} schedule={s} hideEditButton
          onClose={editing ? () => setEditing(false) : undefined} />}
      </div>
    </article>
  );
}

const staffModes = ['Month', 'Week', 'Day', 'Agenda'] as const;
type Mode = typeof staffModes[number];
const shift = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

export default function ScheduleCalendar({ staff = false, periodSelected = false, schedules, initialWeek, initialEvent, applicationHref, emptyText = 'No defenses match this view.' }: {
  periodSelected?: boolean;
  staff?: boolean;
  schedules: DefenseSchedule[]; initialWeek?: boolean; applicationHref?: (id: number) => string;
  emptyText?: string; initialEvent?: number;
}) {
  const modes = staffModes.filter(m => staff || m !== 'Day');
  const storageKey = staff ? 'rkive-staff-calendar' : 'rkive-calendar';
  const [mode, setMode] = useState<Mode>(periodSelected ? 'Agenda' : initialWeek ? 'Week' : 'Month');
  const [cursor, setCursor] = useState(() => periodSelected && schedules.length ? new Date(`${schedules[0].date}T12:00`) : new Date());
  const [selected, setSelected] = useState('');
  const [eventId, setEventId] = useState(initialEvent);
  const [search, setSearch] = useState('');
  const [stage, setStage] = useState('');
  const [department, setDepartment] = useState('');
  const [status, setStatus] = useState('');
  const [showRooms, setShowRooms] = useState(false);
  const [past, setPast] = useState(periodSelected);
  useEffect(() => {
    if (initialWeek || periodSelected) return;
    let preferred: Mode | null = null;
    try { preferred = localStorage.getItem(storageKey) as Mode | null; } catch {}
    setMode(preferred && staffModes.includes(preferred) && (staff || preferred !== 'Day') ? preferred : window.innerWidth < 768 ? 'Agenda' : 'Month');
  }, [initialWeek, periodSelected, staff, storageKey]);
  function choose(value: Mode) {
    setSelected('');
    setMode(value);
    try { localStorage.setItem(storageKey, value); } catch {}
  }
  const now = new Date();
  const today = localDay(now);
  const month = mode === 'Month';
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const start = month ? shift(first, -first.getDay()) : cursor;
  const length = month ? Math.ceil((first.getDay() + new Date(cursor.getFullYear(), cursor.getMonth()+1, 0).getDate()) / 7) * 7 : 7;
  const days = Array.from({ length }, (_, i) => shift(start, i));
  const short = (date: Date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const departments = Array.from(new Set(schedules.map(s => s.department).filter(Boolean))).sort();
  const rows = schedules.filter(s => !s.superseded && s.status !== 'cancelled' && (!stage || s.stage === stage)
    && (!status || (status === 'revised' ? !!s.reschedule_reason : status === 'conflict' ? !!s.conflicts?.length : s.published === (status === 'confirmed')))
    && (!department || s.department === department)
    && [s.department, s.research_title, s.group, s.lead_researcher, s.venue_or_link, s.adviser, s.panel_chair, ...s.panel_members ?? []]
      .join(' ').toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a,b) => a.date.localeCompare(b.date) || a.start_time.localeCompare(b.start_time));
  const byDate = new Map<string, DefenseSchedule[]>();
  for (const row of rows) {
    if (!byDate.has(row.date)) byDate.set(row.date, []);
    byDate.get(row.date)!.push(row);
  }
  const current = rows.find(s => s.schedule_id === eventId);
  const agenda = mode === 'Day' ? byDate.get(localDay(cursor)) ?? [] : selected ? byDate.get(selected) ?? [] : mode === 'Week'
    ? rows.filter(s => s.date >= localDay(start) && s.date <= localDay(days[6]))
    : staff && month ? rows.filter(s => s.date.slice(0, 7) === localDay(first).slice(0, 7))
    : rows.filter(s => (mode === 'Agenda' && past) || isUpcoming(s, now));
  const move = (n: number) => {
    setSelected('');
    setCursor(!n ? now : month ? new Date(cursor.getFullYear(), cursor.getMonth()+n, 1) : shift(cursor, mode === 'Day' ? n : n*7));
  };
  return <div className="rk-print-agenda space-y-5">
    <div className="flex flex-wrap gap-2 print:hidden">
      <input className="rk-input min-w-44 flex-1" type="search" aria-label="Search calendar" placeholder="Search titles, people or venues" value={search} onChange={e => setSearch(e.target.value)} />
      <select className="rk-input !w-auto" aria-label="Defense stage" value={stage} onChange={e => setStage(e.target.value)}>
        <option value="">All stages</option>{['concept','proposal','final'].map(s => <option key={s} value={s}>{s[0].toUpperCase()+s.slice(1)}</option>)}
      </select>
      {staff && <select className="rk-input !w-auto" aria-label="Schedule status" value={status} onChange={e => setStatus(e.target.value)}>
        <option value="">All statuses</option><option value="tentative">Tentative</option>
        <option value="confirmed">Confirmed</option><option value="revised">Rescheduled</option><option value="conflict">Conflict</option>
      </select>}
      {(departments.length > 1 || department) && <select className="rk-input !w-auto max-w-full" aria-label="Department" value={department} onChange={e => setDepartment(e.target.value)}>
        <option value="">All departments</option>{departments.map(d => <option key={d}>{d}</option>)}
      </select>}
      {staff && <button className="rk-btn-secondary" disabled={!agenda.length} onClick={() => {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([calendarExport(agenda)], { type: 'text/calendar;charset=utf-8' }));
        link.download = 'rkive-defenses.ics';
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      }}>Export .ics ({agenda.length})</button>}
      {staff && <button className="rk-btn-secondary" aria-expanded={showRooms} onClick={() => setShowRooms(!showRooms)}>
        <MapPin size={16} />{showRooms ? 'Hide rooms' : 'Check rooms'}
      </button>}
      <button className="rk-btn-secondary" onClick={() => window.print()}>Print</button>
    </div>
    {staff && showRooms && <RoomLookup initialDate={selected || localDay(cursor)} />}
    <div className="rk-card overflow-hidden print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        {mode === 'Agenda' ? <label className="flex items-center gap-2 text-sm print:hidden">
          <input type="checkbox" checked={past} onChange={e => setPast(e.target.checked)} />Include past defenses</label> :
          <div className="flex flex-wrap items-center gap-2">
            <button className="rounded-lg p-2 hover:bg-brandSurface" aria-label="Previous" onClick={() => move(-1)}><ChevronLeft size={18}/></button>
            <h2 aria-live="polite" className="text-center font-sans text-sm font-bold text-brandNavy sm:text-base">{month
              ? cursor.toLocaleDateString('en-US',{month:'long',year:'numeric'}) : mode === 'Day' ? short(cursor) : `${short(start)} - ${short(days[6])}`}</h2>
            <button className="rounded-lg p-2 hover:bg-brandSurface" aria-label="Next" onClick={() => move(1)}><ChevronRight size={18}/></button>
            <button className="rk-btn-secondary rk-btn-sm" onClick={() => move(0)}>Today</button>
          </div>}
        <div className="flex flex-wrap rounded-lg bg-brandSurface p-1 print:hidden">{modes.map(m =>
          <button key={m} aria-pressed={mode === m} onClick={() => choose(m)}
            className={`rounded-md px-3 py-2 text-sm font-semibold ${mode === m ? 'bg-brandNavy text-white' : 'text-mutedSlate'}`}>{m}</button>)}</div>
      </div>
      {(month || mode === 'Week') && <div className="grid grid-cols-7 gap-px border-t border-brandBorder bg-brandBorder">
        {days.slice(0,7).map(d => <div key={d.getDay()} className="bg-brandSurface py-2 text-center text-xs font-semibold text-mutedSlate">{d.toLocaleDateString('en-US',{weekday:'short'})}</div>)}
        {days.map(d => {
          const iso = localDay(d);
          const events = byDate.get(iso) ?? [];
          return <div key={iso} className={`min-h-16 p-1 sm:min-h-24 sm:p-2 ${iso === selected ? 'bg-blue-50' : month && d.getMonth() !== cursor.getMonth() ? 'bg-slate-50 text-slate-400' : 'bg-white'}`}>
            <button aria-label={`${dayLabel(iso)}, ${events.length} defenses`} aria-pressed={iso === selected}
              className="w-full rounded-lg text-sm hover:bg-blue-100 sm:text-left" onClick={() => setSelected(iso === selected ? '' : iso)}>
              <span className={`inline-grid size-7 place-items-center rounded-full ${iso === today ? 'bg-brandNavy font-bold text-white' : ''}`}>{d.getDate()}</span>
              {!!events.length && <span className="block font-bold text-brandNavy lg:hidden">{events.length}</span>}
            </button>
            {events.slice(0,month ? 2 : undefined).map(s => <button key={s.schedule_id} onClick={() => setEventId(s.schedule_id)}
              className={`mt-1 hidden w-full rounded-md border-l-2 p-1.5 text-left text-xs lg:block ${s.conflicts?.length ? 'border-red-600 bg-red-50 text-red-800'
                : staff && s.stage === 'final' ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                : staff && s.stage === 'proposal' ? 'border-violet-600 bg-violet-50 text-violet-900'
                : 'border-brandGold bg-brandNavy-50 text-brandNavy hover:bg-blue-100'}`}>
              {staff && <span className="block truncate">{s.stage_label} · {s.published ? 'Confirmed' : 'Tentative'}</span>}
              <strong>{s.conflicts?.length ? 'Conflict · ' : ''}{defenseTime(s.start_time)}</strong><span className="block truncate">{s.research_title || s.group}</span>
            </button>)}
            {month && events.length > 2 && <button className="rk-link hidden lg:block" onClick={() => setSelected(iso)}>+{events.length-2} more</button>}
          </div>;
        })}
      </div>}
    </div>
    <div className="rk-card divide-y divide-brandBorder">
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
        <h2 className="font-sans text-base font-bold text-brandNavy">{selected ? dayLabel(selected) : mode === 'Day' ? dayLabel(localDay(cursor)) : staff && month ? cursor.toLocaleDateString('en-US',{month:'long',year:'numeric'}) : mode === 'Week' ? 'Week agenda' : mode === 'Agenda' && past ? 'All defenses' : 'Upcoming Defenses'}</h2>
        {selected ? <button className="rk-link" onClick={() => setSelected('')}>Clear date</button> : month && <button className="rk-link" onClick={() => choose('Agenda')}>View all</button>}
      </div>
      {!agenda.length && <p className="p-5 text-sm text-mutedSlate">{emptyText}</p>}
      {agenda.map((s,i) => <div key={s.schedule_id} className={`relative flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4 text-sm hover:bg-brandSurface ${!staff && month && !selected && i >= 5 ? 'hidden print:flex' : 'flex'}`}>
        <time className="w-32 text-xs text-mutedSlate">{short(new Date(`${s.date}T12:00`))}<strong className="block text-base text-brandNavy">{defenseTime(s.start_time)}</strong></time>
        <div className="min-w-0 flex-1 basis-48 [overflow-wrap:anywhere]">
          <button className="text-left font-bold text-brandNavy after:absolute after:inset-0" onClick={() => setEventId(s.schedule_id)}>{s.research_title || s.group || 'Untitled defense'}</button>
          <p className="mt-1 text-xs text-mutedSlate">{staff && s.department && `${s.department} · `}{s.stage_label} · {s.venue_or_link || 'Venue pending'}</p>
        </div>
        {staff && staffStatus(s)}
        {(!staff || !!s.conflicts?.length) && <StatusBadge status={s.conflicts?.length ? 'error' : s.status} label={s.conflicts?.length ? 'Conflict' : s.scheduling_status_label} />}
        <ChevronRight size={16} aria-hidden />
      </div>)}
    </div>
    {current && <Drawer title="Defense Details" close={() => setEventId(undefined)}>
      <p className="font-semibold">{dayLabel(current.date)}</p>
      <DefenseCard staff={staff} key={current.schedule_id} schedule={current} href={applicationHref?.(current.application_id)} />
      {applicationHref && <Link className="rk-btn-secondary" href={applicationHref(current.application_id)}>View Application</Link>}
    </Drawer>}
  </div>;
}
