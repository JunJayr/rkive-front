'use client';

import Link from 'next/link';
import { defenseStart, defenseTime } from './schedule';
import { ScheduleActions } from './DefenseScheduleFields';
import { useMemo, useState } from 'react';
import { AlertCircle, CalendarDays, ChevronLeft, ChevronRight, Clock, LayoutList, MapPin } from 'lucide-react';

import { EmptyState, StatusBadge } from '@/components/common/Feedback';
import type { DefenseSchedule } from '@/redux/features/authApiSlice';

function formatDay(dateIso: string): string {
  const parsed = new Date(`${dateIso}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? dateIso
    : parsed.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

function isoOf(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function todayIso(): string {
  return isoOf(new Date());
}

function monthLabel(year: number, month: number): string {
  return new Date(year, month, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

type ViewMode = 'calendar' | 'agenda';
type RangeFilter = 'all' | 'upcoming' | 'past';

/**
 * Defense schedule calendar + agenda. Data must come from a
 * permission-scoped backend endpoint (/panel/schedule/, or applications the
 * signed-in user may view); this component only renders what was returned.
 * Month navigation switches the visible month; selecting a day in the
 * calendar shows that day's defenses below the grid.
 */
export default function ScheduleCalendar({
  schedules,
  groupLinks = false,
  initialView = 'calendar',
  title = 'Defense schedule calendar',
  emptyText = 'No defense schedules are visible to your account yet.',
}: {
  schedules: DefenseSchedule[];
  groupLinks?: boolean;
  initialView?: ViewMode;
  title?: string;
  emptyText?: string;
}) {
  const sorted = useMemo(
    () => [...schedules].sort((a, b) => `${a.date} ${a.start_time}`.localeCompare(`${b.date} ${b.start_time}`)),
    [schedules],
  );

  const initialMonth = useMemo(() => {
    const today = todayIso();
    const firstUpcoming = sorted.find((s) => s.date >= today) ?? sorted[0];
    if (firstUpcoming) {
      const [y, m] = firstUpcoming.date.split('-').map(Number);
      return { year: y, month: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, [sorted]);

  const [view, setView] = useState<ViewMode>(initialView);
  const [month, setMonth] = useState<typeof initialMonth>();
  const cursor = month ?? initialMonth;
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [range, setRange] = useState<RangeFilter>('all');

  const byDate = useMemo(() => {
    const map = new Map<string, DefenseSchedule[]>();
    sorted.forEach((s) => {
      const list = map.get(s.date) ?? [];
      list.push(s);
      map.set(s.date, list);
    });
    return map;
  }, [sorted]);

  const today = todayIso();

  const filteredForAgenda = useMemo(() => {
    if (range === 'upcoming') return sorted.filter((s) => s.date >= today);
    if (range === 'past') return sorted.filter((s) => s.date < today);
    return sorted;
  }, [sorted, range, today]);

  const agendaGroups = useMemo(() => {
    const map = new Map<string, DefenseSchedule[]>();
    filteredForAgenda.forEach((s) => {
      const list = map.get(s.date) ?? [];
      list.push(s);
      map.set(s.date, list);
    });
    return [...map.entries()];
  }, [filteredForAgenda]);

  const moveMonth = (delta: number) => {
    setMonth((previous) => {
      const c = previous ?? cursor;
      const next = new Date(c.year, c.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const calendarCells = useMemo(() => {
    const first = new Date(cursor.year, cursor.month, 1);
    const startOffset = first.getDay(); // Sunday-first grid
    const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
    const cells: Array<{ iso: string; day: number; inMonth: boolean }> = [];
    for (let i = 0; i < startOffset; i += 1) {
      const d = new Date(cursor.year, cursor.month, 1 - (startOffset - i));
      cells.push({ iso: isoOf(d), day: d.getDate(), inMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push({ iso: isoOf(new Date(cursor.year, cursor.month, day)), day, inMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const last = cells[cells.length - 1];
      const d = new Date(`${last.iso}T00:00:00`);
      d.setDate(d.getDate() + 1);
      cells.push({ iso: isoOf(d), day: d.getDate(), inMonth: false });
    }
    return cells;
  }, [cursor]);

  const selectedSchedules = selectedDay ? (byDate.get(selectedDay) ?? []) : [];

  if (!schedules.length) {
    return (
      <section aria-label={title}>
        <h3 className="mb-3 flex items-center gap-2 font-sans text-[15px] font-bold text-ink">
          <CalendarDays size={16} className="text-brandNavy" aria-hidden /> {title}
        </h3>
        <EmptyState title="No schedules yet" description={emptyText} />
      </section>
    );
  }

  const renderScheduleCard = (schedule: DefenseSchedule) => (
    <li key={schedule.schedule_id} className="rk-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={schedule.status} label={schedule.scheduling_status_label} />
          <span className="text-xs font-semibold text-ink">{schedule.stage_label}</span>
          {schedule.department ? <span className="text-xs text-mutedSlate">{schedule.department}</span> : null}
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink">
          <Clock size={13} aria-hidden /> {defenseTime(schedule.start_time)}
        </span>
      </div>
      <h5 className="mt-2 font-sans text-sm font-bold text-ink">
        {groupLinks ? <Link className="rk-link" href={`/panel/students/${schedule.application_id}`}>
          {schedule.research_title || schedule.group || 'Untitled defense'}
        </Link> : schedule.research_title || schedule.group || 'Untitled defense'}
      </h5>
      <p className="mt-1 text-xs text-mutedSlate">
        {schedule.lead_researcher ? `Research group / lead: ${schedule.lead_researcher}` : `Group: ${schedule.group}`}
        {schedule.adviser ? ` · Adviser: ${schedule.adviser}` : ''}
      </p>
      <p className="mt-1 flex items-center gap-1.5 text-xs text-mutedSlate">
        <MapPin size={13} aria-hidden /> {schedule.venue_or_link || 'Venue to be announced'}
      </p>
      <p className="mt-2 text-sm font-semibold text-ink">{schedule.approval_status_label}</p>
      <details className="mt-2 text-sm" open={view === 'calendar' || undefined}>
        <summary className="cursor-pointer font-semibold text-brandNavy">Defense details</summary>
        <p className="mt-2">Panel chair: {schedule.panel_chair || 'Unassigned'}</p>
        <p>Panel members: {schedule.panel_members?.join(', ') || 'Unassigned'}</p>
        {schedule.reschedule_reason && <p>Revision {schedule.revision_number}: {schedule.reschedule_reason}</p>}
        <ScheduleActions schedule={schedule} />
      </details>
      {!!schedule.conflicts?.length && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-danger/25 bg-danger/10 p-3 text-xs leading-5 text-[#9c2b2b]">
          <AlertCircle className="mt-0.5 shrink-0" size={14} aria-hidden />
          <span>
            <span className="font-bold">Overlapping confirmed defense:</span>{' '}
            {schedule.conflicts.map((c) => `${c.stage_label} · ${c.group} · ${defenseStart(c)} (${c.conflicting_panelists.join(', ')})`).join('; ')}
          </span>
        </div>
      )}
    </li>
  );

  return (
    <section aria-label={title} className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="flex items-center gap-2 font-sans text-[15px] font-bold text-ink">
          <CalendarDays size={16} className="text-brandNavy" aria-hidden /> {title}
          <span className="rounded-md bg-brandSurface px-2 py-0.5 text-xs font-semibold text-mutedSlate ring-1 ring-brandBorder">{schedules.length}</span>
        </h3>
        <div className="ml-auto flex flex-wrap items-center gap-1.5" role="group" aria-label="Schedule view">
          <button
            type="button"
            onClick={() => setView('calendar')}
            aria-pressed={view === 'calendar'}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold ring-1 transition ${view === 'calendar' ? 'bg-brandNavy text-white ring-brandNavy' : 'bg-white text-ink ring-brandBorder hover:bg-brandSurface'}`}
          >
            <CalendarDays size={13} aria-hidden /> Calendar
          </button>
          <button
            type="button"
            onClick={() => setView('agenda')}
            aria-pressed={view === 'agenda'}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold ring-1 transition ${view === 'agenda' ? 'bg-brandNavy text-white ring-brandNavy' : 'bg-white text-ink ring-brandBorder hover:bg-brandSurface'}`}
          >
            <LayoutList size={13} aria-hidden /> Agenda
          </button>
        </div>
      </div>

      {view === 'calendar' ? (
        <>
          <div className="rk-card p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <button type="button" onClick={() => moveMonth(-1)} aria-label="Previous month" className="inline-flex h-8 w-8 items-center justify-center rounded-lg ring-1 ring-brandBorder bg-white text-ink transition hover:bg-brandSurface">
                <ChevronLeft size={16} aria-hidden />
              </button>
              <h4 className="font-sans text-sm font-bold text-ink">{monthLabel(cursor.year, cursor.month)}</h4>
              <button type="button" onClick={() => moveMonth(1)} aria-label="Next month" className="inline-flex h-8 w-8 items-center justify-center rounded-lg ring-1 ring-brandBorder bg-white text-ink transition hover:bg-brandSurface">
                <ChevronRight size={16} aria-hidden />
              </button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase tracking-wide text-mutedSlate" aria-hidden="true">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d} className="py-1">{d}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((cell) => {
                const daySchedules = byDate.get(cell.iso) ?? [];
                const isToday = cell.iso === today;
                const isSelected = cell.iso === selectedDay;
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDay(cell.iso)}
                    aria-label={`${formatDay(cell.iso)}${daySchedules.length ? `, ${daySchedules.length} defense(s)` : ''}`}
                    aria-pressed={isSelected}
                    className={`min-w-0 min-h-[4.25rem] rounded-lg p-1.5 text-left align-top ring-1 transition sm:min-h-[5.5rem] ${
                      isSelected
                        ? 'bg-brandNavy text-white ring-brandNavy'
                        : isToday
                          ? 'bg-brandGold/15 ring-brandGold/60 hover:bg-brandGold/25'
                          : 'bg-white ring-brandBorder hover:bg-brandSurface'
                    } ${cell.inMonth ? '' : 'opacity-45'}`}
                  >
                    <span className={`text-xs font-bold ${isSelected ? 'text-white' : 'text-ink'}`}>{cell.day}</span>
                    <span className="mt-0.5 block space-y-0.5">
                      {daySchedules.slice(0, 2).map((s) => (
                        <span key={s.schedule_id} className={`block truncate rounded px-1 py-0.5 text-[10px] font-semibold leading-tight ${isSelected ? 'bg-white/20 text-white' : 'bg-brandNavy-50 text-brandNavy'}`}>
                          {defenseTime(s.start_time)} {s.stage_label} · {s.research_title}
                        </span>
                      ))}
                      {daySchedules.length > 2 ? (
                        <span className={`block px-1 text-[10px] font-semibold ${isSelected ? 'text-white' : 'text-mutedSlate'}`}>+{daySchedules.length - 2} more</span>
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedDay ? (
            <div>
              <h4 className="mb-2.5 font-sans text-[13px] font-bold text-ink">{formatDay(selectedDay)}</h4>
              {selectedSchedules.length ? (
                <ul className="grid gap-3 lg:grid-cols-2">{selectedSchedules.map(renderScheduleCard)}</ul>
              ) : (
                <EmptyState title="No defenses on this day" description="Select a highlighted day with defenses, or change month." />
              )}
            </div>
          ) : (
            <p className="text-xs text-mutedSlate">Select a day to see its defenses. Use the arrows for other months.</p>
          )}
        </>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Agenda range">
            {([
              { key: 'all', label: 'All defenses' },
              { key: 'upcoming', label: 'Upcoming' },
              { key: 'past', label: 'Past' },
            ] as Array<{ key: RangeFilter; label: string }>).map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => setRange(option.key)}
                aria-pressed={range === option.key}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ring-1 transition ${range === option.key ? 'bg-brandNavy text-white ring-brandNavy' : 'bg-white text-ink ring-brandBorder hover:bg-brandSurface'}`}
              >
                {option.label}
              </button>
            ))}
          </div>
          {agendaGroups.length ? agendaGroups.map(([date, daySchedules]) => (
            <div key={date}>
              <h4 className="mb-2.5 font-sans text-[13px] font-bold text-ink">{formatDay(date)}</h4>
              <ul className="grid gap-3 lg:grid-cols-2">{daySchedules.map(renderScheduleCard)}</ul>
            </div>
          )) : (
            <EmptyState title="No defenses in this range" description="Try another range or month." />
          )}
        </>
      )}
    </section>
  );
}
