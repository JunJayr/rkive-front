import type { ReactNode } from 'react';
import { BookOpen, ChevronDown } from 'lucide-react';
import type { PanelStudentDetail } from '@/redux/features/authApiSlice';
import { StatusBadge } from '../Feedback';
import { scheduleSummary } from '../workflow/schedule';
import { formatDateTime } from '../workflow/errors';

const heading = 'text-xs font-semibold uppercase tracking-wider text-slate-600';
type Person = { name: string; is_lead?: boolean; student_number?: string; email?: string };

export function GroupSummary({ title, stage, members, committee, status, context }: {
  title: string; stage: string; members: Person[]; status: ReactNode; context?: string;
  committee: { name?: string; role: string; department?: string }[];
}) {
  return <>
    <section className="rounded-xl border border-brandBorder p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="grid size-10 place-items-center rounded-full bg-brandNavy text-brandGold"><BookOpen size={19} aria-hidden /></span>
        <span className="mr-auto rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-brandNavy">{stage || 'Registration'}</span>
        {status}
      </div>
      <h3 className="mt-3 text-lg font-semibold leading-snug text-brandNavy">{title || 'Research title pending'}</h3>
      {context && <p className="mt-1 text-sm text-mutedSlate">{context}</p>}
    </section>
    <div className="grid gap-3 sm:grid-cols-2">
      {[
        { title: 'Group roster', people: members.map(p => ({
          name: p.name, note: [p.student_number, p.email].filter(Boolean), badge: p.is_lead ? 'Lead' : '',
        })) },
        { title: 'Faculty committee', people: committee.map(p => ({
          name: p.name || 'Unassigned', note: [p.department].filter(Boolean),
          badge: p.role === 'adviser' ? 'Adviser' : p.role === 'panel_chair' ? 'Chair' : 'Member',
        })) },
      ].map(section => <section key={section.title} className="rounded-xl border border-brandBorder bg-brandSurface/60 px-4 pt-4">
        <h3 className={heading}>{section.title} ({section.people.length})</h3>
        <ul className="divide-y divide-brandBorder">
          {section.people.map((p, i) => <li key={i} className="py-3">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="text-sm font-semibold text-brandNavy">{p.name}</span>
              {p.badge && <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-900">{p.badge}</span>}
            </div>
            {p.note.map((text, j) => <p key={j} className="mt-1 text-xs text-mutedSlate">{text}</p>)}
          </li>)}
        </ul>
        {!section.people.length && <p className="py-3 text-sm text-mutedSlate">No names listed.</p>}
      </section>)}
    </div>
  </>;
}

export function GroupDetails({ detail, faculty_name }: { detail: PanelStudentDetail; faculty_name: string }) {
  const { application, research, student, proponents, group_members, defense_history } = detail;
  const lead = proponents.find(p => p.is_lead)?.name || research.lead_researcher || student.name;
  const members: Person[] = proponents.map(p => ({ ...p, is_lead: p.name === lead }));
  if (lead && !members.some(p => p.is_lead)) members.unshift({ ...student, name: lead, is_lead: true });
  for (const person of group_members) {
    if (!members.some(p => p.name === person.name || (p.email && p.email === person.email))) members.push(person);
  }
  const s = application.schedule;
  const schedule = s && s.application_id === application.application_id && s.stage === application.stage && s.attempt === application.attempt ? s : null;
  return <>
    <GroupSummary title={research.research_title} stage={research.stage_label} members={members}
      committee={application.faculty_roster} context={`${faculty_name} · ${detail.my_role_label}`}
      status={<StatusBadge status={research.status} />} />
    <section className="space-y-3 rounded-xl border border-brandBorder p-4 text-sm">
      <h3 className={heading}>Defense schedule</h3>
      {schedule ? <><StatusBadge status={schedule.status} label={schedule.scheduling_status_label} />
        <p className="font-semibold text-brandNavy">{scheduleSummary(schedule)}</p></>
        : <p className="text-mutedSlate">No schedule on record.</p>}
      {research.documenter && <p>Documenter: {research.documenter}</p>}
      {research.lead_contactno && <p>Lead contact: {research.lead_contactno}</p>}
      {research.decision_reason && <p>Decision reason: {research.decision_reason}</p>}
    </section>
    <section className="space-y-2">
      <h3 className={heading}>Defense history</h3>
      {!defense_history.length && <p className="text-sm text-mutedSlate">No defense submissions yet.</p>}
      {defense_history.map(stage => <details className="group rounded-xl border border-brandBorder p-4 text-sm" key={stage.application_id}>
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2">
          <span className="mr-auto font-semibold text-brandNavy">{stage.stage_label} · Attempt {stage.attempt}</span>
          <StatusBadge status={stage.status} label={stage.approval_status_label} />
          <ChevronDown size={16} className="group-open:rotate-180" aria-hidden />
        </summary>
        <div className="mt-3 space-y-1 text-mutedSlate">
          <p>Panel approvals: {stage.panel_approved}/{stage.panel_count}</p>
          <p>Submitted: {formatDateTime(stage.submitted_at || stage.created_at)}</p>
          {stage.approved_at && <p>Approved: {formatDateTime(stage.approved_at)}</p>}
          {(stage.schedule_history?.length ? stage.schedule_history : stage.schedule ? [stage.schedule] : []).map(item =>
            <p key={item.schedule_id}>{item.superseded ? 'Superseded' : item.scheduling_status_label} · {scheduleSummary(item)} {item.reschedule_reason}</p>)}
        </div>
      </details>)}
    </section>
  </>;
}
