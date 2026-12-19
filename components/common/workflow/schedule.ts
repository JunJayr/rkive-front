import type { ScheduleInput } from '@/redux/features/authApiSlice';

export function scheduleWarning(s: ScheduleInput) {
  if (!s.date || !s.start_time || !s.end_time || !s.venue_or_link.trim())
    return 'Enter a date, start time, end time and venue to continue.';
  return s.end_time <= s.start_time ? 'End time must be after start time.' : '';
}

export function scheduleSummary(s: ScheduleInput) {
  return `${s.date} · ${s.start_time}–${s.end_time} · ${s.venue_or_link.trim()}`;
}
