import type { DefenseSchedule, ScheduleInput } from '@/redux/features/authApiSlice';

export function localDay(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function defenseWeek(now = new Date()) {
  const last = new Date(now);
  last.setDate(now.getDate() + 6);
  return { from: localDay(now), to: localDay(last) };
}

export function isUpcoming(s: Pick<DefenseSchedule, 'date' | 'start_time'>, now: Date) {
  const today = localDay(now);
  return s.date > today || (s.date === today && s.start_time.slice(0, 5) >= now.toTimeString().slice(0, 5));
}

export function upcomingDefenses(schedules: DefenseSchedule[], now = new Date()) {
  const { to } = defenseWeek(now);
  return schedules.filter(s => s.date <= to && isUpcoming(s, now));
}

export function scheduleWarning(s: ScheduleInput) {
  if (!s.date || !s.start_time || !s.venue_or_link.trim())
    return 'Enter a date, start time and venue to continue.';
  if (s.end_time && s.end_time <= s.start_time) return 'End time must be after start time.';
  return '';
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

export function defenseStart(s: Pick<ScheduleInput, 'date' | 'start_time'>) {
  return [defenseDate(s.date), defenseTime(s.start_time)].filter(Boolean).join(' @ ');
}

export function scheduleSummary(s: ScheduleInput) {
  return [defenseStart(s), s.venue_or_link.trim()].filter(Boolean).join(' · ');
}
