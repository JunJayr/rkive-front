'use client';

import { useMemo } from 'react';
import { AlertCircle, CalendarDays, Clock, MapPin, Users } from 'lucide-react';

import { EmptyState, StatusBadge } from '@/components/common/Feedback';
import type { DefenseSchedule } from '@/redux/features/authApiSlice';

function formatDay(dateIso: string): string {
  const parsed = new Date(`${dateIso}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? dateIso
    : parsed.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

/**
 * Defense schedule calendar/list grouped by date. Data must come from a
 * permission-scoped backend endpoint (/panel/schedule/, or applications the
 * signed-in user may view); this component only renders what was returned.
 */
export default function ScheduleCalendar({
  schedules,
  title = 'Defense schedule calendar',
  emptyText = 'No defense schedules are visible to your account yet.',
}: {
  schedules: DefenseSchedule[];
  title?: string;
  emptyText?: string;
}) {
  const grouped = useMemo(() => {
    const map = new Map<string, DefenseSchedule[]>();
    [...schedules]
      .sort((a, b) => `${a.date} ${a.start_time}`.localeCompare(`${b.date} ${b.start_time}`))
      .forEach((schedule) => {
        const list = map.get(schedule.date) ?? [];
        list.push(schedule);
        map.set(schedule.date, list);
      });
    return [...map.entries()];
  }, [schedules]);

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

  return (
    <section aria-label={title} className="space-y-6">
      <h3 className="flex items-center gap-2 font-sans text-[15px] font-bold text-ink">
        <CalendarDays size={16} className="text-brandNavy" aria-hidden /> {title}
        <span className="rounded-md bg-brandSurface px-2 py-0.5 text-xs font-semibold text-mutedSlate ring-1 ring-brandBorder">{schedules.length}</span>
      </h3>
      {grouped.map(([date, daySchedules]) => (
        <div key={date}>
          <h4 className="mb-2.5 font-sans text-[13px] font-bold text-ink">{formatDay(date)}</h4>
          <ul className="grid gap-3 lg:grid-cols-2">
            {daySchedules.map((schedule) => (
              <li key={schedule.schedule_id} className="rk-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={schedule.status} />
                    <span className="text-xs font-semibold text-ink">{schedule.stage_label}</span>
                    {schedule.department ? <span className="text-xs text-mutedSlate">{schedule.department}</span> : null}
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink">
                    <Clock size={13} aria-hidden /> {schedule.start_time}–{schedule.end_time}
                  </span>
                </div>
                <h5 className="mt-2 font-sans text-sm font-bold text-ink">
                  {schedule.research_title || schedule.group || 'Untitled defense'}
                </h5>
                <p className="mt-1 text-xs text-mutedSlate">
                  {schedule.lead_researcher ? `Research group / lead: ${schedule.lead_researcher}` : `Group: ${schedule.group}`}
                  {schedule.adviser ? ` · Adviser: ${schedule.adviser}` : ''}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-mutedSlate">
                  <MapPin size={13} aria-hidden /> {schedule.venue_or_link || 'Venue to be announced'}
                </p>
                {!!schedule.panelists?.length && (
                  <p className="mt-1 flex items-start gap-1.5 text-xs text-mutedSlate">
                    <Users className="mt-0.5 shrink-0" size={13} aria-hidden />
                    <span>Panelists: {schedule.panelists.join(', ')}</span>
                  </p>
                )}
                {!!schedule.conflicts?.length && (
                  <div className="mt-3 flex items-start gap-2 rounded-lg border border-danger/25 bg-danger/10 p-3 text-xs leading-5 text-[#9c2b2b]">
                    <AlertCircle className="mt-0.5 shrink-0" size={14} aria-hidden />
                    <span>
                      <span className="font-bold">Overlapping confirmed defense:</span>{' '}
                      {schedule.conflicts.map((c) => `${c.stage_label} · ${c.group} · ${c.date} ${c.start_time}–${c.end_time} (${c.conflicting_panelists.join(', ')})`).join('; ')}
                    </span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
