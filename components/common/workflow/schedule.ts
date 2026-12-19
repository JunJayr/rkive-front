import type { DefenseSchedule, ScheduleInput } from '@/redux/features/authApiSlice';

function localDay(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function defenseWeek(now = new Date()) {
  const last = new Date(now);
  last.setDate(now.getDate() + 6);
  return { from: localDay(now), to: localDay(last) };
}

export function upcomingDefenses(schedules: DefenseSchedule[], now = new Date()) {
  const { from, to } = defenseWeek(now);
  const time = now.toTimeString().slice(0, 5);
  return schedules.filter(s => s.date <= to && (s.date > from || (s.date === from && s.end_time.slice(0, 5) > time)));
}

export function scheduleWarning(s: ScheduleInput) {
  if (!s.date || !s.start_time || !s.end_time || !s.venue_or_link.trim())
    return 'Enter a date, start time, end time and venue to continue.';
  return s.end_time <= s.start_time ? 'End time must be after start time.' : '';
}

export function scheduleSummary(s: ScheduleInput) {
  return `${s.date} · ${s.start_time}–${s.end_time} · ${s.venue_or_link.trim()}`;
}
