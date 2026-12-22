'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AlertCircle, ChevronDown, ChevronLeft, ChevronRight, Clock, ExternalLink, MapPin, Pencil } from 'lucide-react';
import { EmptyState, StatusBadge } from '@/components/common/Feedback';
import type { DefenseSchedule } from '@/redux/features/authApiSlice';
import { ScheduleActions } from './DefenseScheduleFields';
import { defenseStart, defenseTime, isUpcoming, localDay } from './schedule';

type Range = 'upcoming' | 'past' | 'all';

function dayLabel(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  });
}

function DefenseCard({ schedule: s, groupLinks }: { schedule: DefenseSchedule; groupLinks: boolean }) {
  const [editing, setEditing] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const title = s.research_title || s.group || 'Untitled defense';
  const venue = s.venue_or_link?.trim();
  return (
    <li className="rk-card min-w-0 overflow-hidden text-sm text-ink [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brandBorder bg-brandNavy-50/50 px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <time dateTime={`${s.date}T${s.start_time}`} className="flex items-center gap-2 text-lg font-bold text-brandNavy">
            <Clock size={17} aria-hidden />{defenseTime(s.start_time)}
          </time>
          <span className="font-semibold">{s.stage_label}</span>
        </div>
        <StatusBadge status={s.status} label={s.status === 'confirmed' ? 'Confirmed' : s.scheduling_status_label} />
      </div>
      <div className="space-y-2 px-4 py-4">
        <h4 className="font-sans text-base font-bold leading-snug">
          {groupLinks ? <Link className="text-brandNavy underline-offset-4 hover:underline" href={`/panel/students/${s.application_id}`}>{title}</Link> : title}
        </h4>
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
          <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-1 py-1 font-semibold text-brandNavy">
            Defense details <ChevronDown aria-hidden size={16} className={`transition-transform ${expanded ? 'rotate-180' : ''}`} />
          </button>
          {s.can_reschedule && !editing && <button type="button" className="rk-btn-secondary rk-btn-sm ml-auto"
            onClick={() => setEditing(true)}><Pencil size={14} aria-hidden /> Edit Schedule</button>}
        </div>
        {expanded && <dl className="mt-3 grid gap-x-4 gap-y-1 sm:grid-cols-[auto_1fr]">
            {[
              ['Department', s.department], ['Adviser', s.adviser], ['Panel chair', s.panel_chair || 'Unassigned'],
              ['Panel members', s.panel_members?.join(' · ') || 'Unassigned'],
              [`Reason for change (revision ${s.revision_number})`, s.reschedule_reason],
            ].map(([label, value]) => value && (
              <div key={label} className="sm:contents">
                <dt className="text-mutedSlate">{label}</dt><dd>{value}</dd>
              </div>
            ))}
          </dl>}
        {(s.can_authorize || (s.can_reschedule && editing)) && <ScheduleActions
          key={editing ? 'edit' : 'authorize'} schedule={s} hideEditButton
          onClose={editing ? () => setEditing(false) : undefined} />}
      </div>
    </li>
  );
}

export default function ScheduleCalendar({
  schedules, groupLinks = false, initialRange = 'all', title = 'Your defenses',
  emptyText = 'Your defense schedules will appear here once approved.',
}: {
  schedules: DefenseSchedule[];
  groupLinks?: boolean;
  initialRange?: Range;
  title?: string;
  emptyText?: string;
}) {
  const [range, setRange] = useState<Range>(initialRange);
  const [selected, setSelected] = useState('');
  const [month, setMonth] = useState<Date>();
  const now = new Date();
  const today = localDay(now);
  const sorted = [...schedules].sort((a, b) => a.date.localeCompare(b.date) || a.start_time.localeCompare(b.start_time));
  const days = new Map<string, DefenseSchedule[]>();
  for (const schedule of sorted) {
    if (!days.has(schedule.date)) days.set(schedule.date, []);
    days.get(schedule.date)!.push(schedule);
  }
  const upcomingIndex = sorted.findIndex(s => isUpcoming(s, now));
  const split = upcomingIndex < 0 ? sorted.length : upcomingIndex;
  const focus = range === 'past' ? sorted[split - 1] : sorted[split] ?? sorted[split - 1];
  const cursor = month ?? (focus ? new Date(`${focus.date}T00:00:00`) : now);
  const year = cursor.getFullYear();
  const index = cursor.getMonth();
  const offset = new Date(year, index, 1).getDay();
  const length = new Date(year, index + 1, 0).getDate();
  const groups = [...days.entries()].map(([date, rows]): [string, DefenseSchedule[]] => {
    if (selected) return [date, date === selected ? rows : []];
    return [date, range === 'all' ? rows : rows.filter(s => isUpcoming(s, now) === (range === 'upcoming'))];
  }).filter(([, rows]) => rows.length);
  if (!selected && range === 'past') groups.reverse();
  const count = groups.reduce((sum, [, rows]) => sum + rows.length, 0);

  function chooseRange(value: Range) {
    setRange(value);
    setSelected('');
    setMonth(undefined);
  }

  if (!schedules.length) return <EmptyState title="No defenses found" description={emptyText} />;

  return (
    <section aria-label={title} className="grid items-start gap-5 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <div className="rk-card min-w-0 p-4">
        <div className="flex items-center justify-between">
          <button type="button" aria-label="Previous month" className="rounded-lg p-2 hover:bg-brandSurface"
            onClick={() => setMonth(new Date(year, index - 1, 1))}><ChevronLeft size={18} /></button>
          <h3 aria-live="polite" className="font-sans text-base font-bold text-ink">
            {cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </h3>
          <button type="button" aria-label="Next month" className="rounded-lg p-2 hover:bg-brandSurface"
            onClick={() => setMonth(new Date(year, index + 1, 1))}><ChevronRight size={18} /></button>
        </div>
        <div className="mt-3 grid grid-cols-7 gap-1 text-center">
          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d =>
            <span key={d} className="pb-1 text-xs font-semibold text-mutedSlate">{d}</span>)}
          {Array.from({ length }, (_, i) => {
            const iso = localDay(new Date(year, index, i + 1));
            const n = days.get(iso)?.length ?? 0;
            return (
              <button key={iso} type="button" style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
                aria-label={`${dayLabel(iso)}, ${n} ${n === 1 ? 'defense' : 'defenses'}`}
                aria-current={iso === today ? 'date' : undefined} aria-pressed={iso === selected}
                onClick={() => setSelected(iso)}
                className={`relative h-10 rounded-lg text-sm transition ${iso === selected
                  ? 'bg-brandNavy font-bold text-white' : n ? 'bg-brandNavy-50 font-bold text-brandNavy hover:bg-blue-100'
                    : 'text-mutedSlate hover:bg-brandSurface'} ${iso === today ? 'ring-2 ring-inset ring-brandGold' : ''}`}>
                {i + 1}
                {n > 0 && <span aria-hidden className={`absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full ${iso === selected ? 'bg-white' : 'bg-brandNavy'}`} />}
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-brandBorder pt-3 text-xs">
          <span className="flex items-center gap-2 text-mutedSlate"><span className="h-2 w-2 rounded-full bg-brandNavy" />Defense scheduled</span>
          <button type="button" className="rk-link" onClick={() => { setMonth(now); setSelected(today); }}>Today</button>
        </div>
        <p className="mt-2 text-xs leading-5 text-mutedSlate">Select a date to see that day’s defenses.</p>
      </div>
      <div className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-sans text-lg font-bold text-ink">{title}</h2>
          <div role="group" aria-label="Show defenses" className="flex rounded-xl border border-brandBorder bg-white p-1">
            {(['upcoming', 'past', 'all'] as const).map(option => (
              <button key={option} type="button" aria-pressed={!selected && range === option} onClick={() => chooseRange(option)}
                className="rounded-lg px-3 py-2 text-sm font-semibold capitalize text-brandNavy hover:bg-brandSurface aria-pressed:bg-brandNavy aria-pressed:text-white">
                {option}
              </button>
            ))}
          </div>
        </div>
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 text-sm text-mutedSlate">
          <span>{count} {count === 1 ? 'defense' : 'defenses'} {selected ? `on ${dayLabel(selected)}` :
            range === 'upcoming' ? 'scheduled to start' : range === 'past' ? 'with a past start time' : 'in total'}</span>
          {selected && <button type="button" className="rk-link" onClick={() => chooseRange(range)}>Clear date</button>}
        </div>
        {groups.map(([date, rows]) => (
          <section key={date}>
            {!selected && <h3 className="mb-2 flex items-center gap-3 font-sans text-sm font-bold text-brandNavy after:h-px after:flex-1 after:bg-brandBorder">
              {date === today && 'Today · '}{dayLabel(date)}
            </h3>}
            <ul className="space-y-3">{rows.map(s => <DefenseCard key={s.schedule_id} schedule={s} groupLinks={groupLinks} />)}</ul>
          </section>
        ))}
        {!count && <div className="rk-card p-6 text-center">
          <p className="font-semibold text-ink">{selected ? 'No defenses on this date.' : `No ${range} defenses.`}</p>
          <button type="button" className="rk-link mt-3" onClick={() => chooseRange('all')}>Show all defenses</button>
        </div>}
      </div>
    </section>
  );
}
