'use client';

import { useMemo } from 'react';
import { FiAlertCircle, FiCalendar, FiClock, FiMapPin, FiUsers } from 'react-icons/fi';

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
        <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-[#142F63]">
          <FiCalendar /> {title}
        </h3>
        <EmptyState title="No schedules yet" description={emptyText} />
      </section>
    );
  }

  return (
    <section aria-label={title} className="space-y-6">
      <h3 className="flex items-center gap-2 text-base font-bold text-[#142F63]">
        <FiCalendar /> {title}
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{schedules.length}</span>
      </h3>
      {grouped.map(([date, daySchedules]) => (
        <div key={date}>
          <h4 className="mb-2 text-sm font-bold text-slate-800">{formatDay(date)}</h4>
          <ul className="grid gap-3 lg:grid-cols-2">
            {daySchedules.map((schedule) => (
              <li key={schedule.schedule_id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={schedule.status} />
                    <span className="text-xs font-semibold text-slate-600">{schedule.stage_label}</span>
                    {schedule.department ? <span className="text-xs text-slate-500">{schedule.department}</span> : null}
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                    <FiClock size={13} /> {schedule.start_time}–{schedule.end_time}
                  </span>
                </div>
                <h5 className="mt-2 text-sm font-bold text-slate-900">
                  {schedule.research_title || schedule.group || 'Untitled defense'}
                </h5>
                <p className="mt-1 text-xs text-slate-600">
                  {schedule.lead_researcher ? `Research group / lead: ${schedule.lead_researcher}` : `Group: ${schedule.group}`}
                  {schedule.adviser ? ` · Adviser: ${schedule.adviser}` : ''}
                </p>
                <p className="mt-1 flex items-center gap-1 text-xs text-slate-600">
                  <FiMapPin size={13} /> {schedule.venue_or_link || 'Venue to be announced'}
                </p>
                {!!schedule.panelists?.length && (
                  <p className="mt-1 flex items-start gap-1 text-xs text-slate-600">
                    <FiUsers className="mt-0.5 shrink-0" size={13} />
                    <span>Panelists: {schedule.panelists.join(', ')}</span>
                  </p>
                )}
                {!!schedule.conflicts?.length && (
                  <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                    <FiAlertCircle className="mt-0.5 shrink-0" />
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
