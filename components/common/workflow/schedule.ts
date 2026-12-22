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

const calendarDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });

export function defenseDate(value: string) {
  if (!value) return '';
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? value : calendarDate.format(date).toUpperCase();
}

export function defenseTime(value: string) {
  if (!value) return '';
  const [hour, minute] = value.split(':').map(Number);
  if (hour === 12 && minute === 0) return '12NN';
  const minutes = minute ? `:${String(minute).padStart(2, '0')}` : '';
  return `${hour % 12 || 12}${minutes}${hour < 12 ? 'AM' : 'PM'}`;
}

export function scheduleSummary(s: ScheduleInput) {
  const start = defenseTime(s.start_time);
  const end = defenseTime(s.end_time);
  const times = [start, end].filter(Boolean).join('–');
  const when = [defenseDate(s.date), times].filter(Boolean).join(' @ ');
  return [when, s.venue_or_link.trim()].filter(Boolean).join(' · ');
}
