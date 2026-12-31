import type { DefenseSchedule } from '@/redux/features/authApiSlice';

function text(value: string) {
  return value.replace(/[\\;,]/g, '\\$&').replace(/\r\n?|\n/g, '\\n');
}

function fold(line: string) {
  const encoder = new TextEncoder();
  let bytes = 0, output = '';
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) {
      output += '\r\n ';
      bytes = 1;
    }
    output += char;
    bytes += size;
  }
  return output;
}

export function calendarExport(rows: DefenseSchedule[], now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//RKIVE//Defense Calendar//EN'];
  for (const s of rows) {
    if (s.superseded || s.status === 'cancelled') continue;
    // RKIVE stores campus wall-clock times without a timezone.
    const time = (value: string) => `${s.date.replaceAll('-', '')}T${value.slice(0, 5).replace(':', '')}00`;
    lines.push('BEGIN:VEVENT', `UID:defense-${s.application_id}-${s.attempt}@rkive`,
      `DTSTAMP:${stamp}`, `SEQUENCE:${s.revision_number}`, `DTSTART:${time(s.start_time)}`);
    if (s.end_time && s.end_time > s.start_time) lines.push(`DTEND:${time(s.end_time)}`);
    lines.push(`STATUS:${s.published ? 'CONFIRMED' : 'TENTATIVE'}`, 'CLASS:PRIVATE',
      `SUMMARY:${s.published ? '' : '[Tentative] '}${text(s.stage_label)}: ${text(s.research_title || s.group)}`,
      `LOCATION:${text(s.venue_or_link || '')}`, 'END:VEVENT');
  }
  return [...lines, 'END:VCALENDAR', ''].map(fold).join('\r\n');
}
