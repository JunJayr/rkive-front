import type { DefenseSchedule, FacultyWorkload, WorkflowApplication } from '@/redux/features/authApiSlice';

export const workloadTotal = (row: FacultyWorkload) => row.adviser + row.chair + row.member;

export function orderedFaculty(rows: FacultyWorkload[]) {
  return [...rows].sort((a, b) => workloadTotal(b) - workloadTotal(a) || a.name.localeCompare(b.name));
}

export function mergedSchedules(personal: DefenseSchedule[], applications: WorkflowApplication[]) {
  const schedules = new Map<number, DefenseSchedule>();
  for (const app of applications) {
    const s = app.schedule;
    if (s?.published) schedules.set(s.schedule_id, s);
  }
  for (const s of personal) {
    if (s.published === false) continue;
    // The assignment feed includes conflicts; the application can also include Dean authorization.
    schedules.set(s.schedule_id, { ...schedules.get(s.schedule_id), ...s });
  }
  return Array.from(schedules.values()).filter(s => s.status !== 'cancelled' && !s.superseded)
    .sort((a, b) => a.date.localeCompare(b.date) || a.start_time.localeCompare(b.start_time));
}

export function groupApplications(rows: WorkflowApplication[]) {
  const groups = new Map<string, WorkflowApplication[]>();
  for (const row of rows) {
    // Never merge unrelated legacy records on a title or a person's name.
    const key = row.nomination_id ? `nomination:${row.nomination_id}` : `application:${row.application_id}`;
    const history = groups.get(key) ?? [];
    history.push(row);
    groups.set(key, history);
  }
  const stages = ['concept', 'proposal', 'final'];
  return Array.from(groups.values(), history => history.sort((a, b) =>
    stages.indexOf(b.stage) - stages.indexOf(a.stage) || b.application_id - a.application_id));
}

export function reportCsv(rows: (string | number)[][]) {
  return rows.map(row => row.map(value => {
    const text = String(value ?? '');
    const safe = /^\s*[=+@-]/.test(text) ? `'${text}` : text;
    return `"${safe.replaceAll('"', '""')}"`;
  }).join(',')).join('\r\n');
}
