'use client';

import Link from 'next/link';
import { defenseTime } from '@/components/common/workflow/schedule';
import { useState, type ReactNode } from 'react';
import { CalendarDays, ChevronDown, History, Pencil, type LucideIcon } from 'lucide-react';
import { toast } from 'react-toastify';
import Drawer from '../workflow/Drawer';
import { GroupDetails, GroupSummary } from './GroupDetails';
import { RosterEditor } from '@/components/common/workflow/ManagePanelRoster';
import { ScheduleActions, scheduleSummary } from '@/components/common/workflow/DefenseScheduleFields';
import { RevisionVerificationCard } from '@/components/common/academic/AcademicWorkflowTools';
import { ActionSpinner, Notice, StatusBadge } from '@/components/common/Feedback';
import Panel from '@/components/common/workflow/Panel';
import { formatDateTime, workflowErrorText } from '@/components/common/workflow/errors';
import {
  useGetPanelStudentDetailQuery, useGetDirectoryGroupQuery, useGetRosterGroupsQuery, useUpdateProponentsMutation,
  type PanelStudentDetail, type RosterGroup,
} from '@/redux/features/authApiSlice';

type Stage = PanelStudentDetail['defense_history'][number];

const cardClass = 'min-w-0 !shadow-none [&>div:first-child]:items-center';

function Heading({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600"><Icon size={16} aria-hidden />{children}</span>;
}

function Field({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return <div>
    <dt className="text-[11px] font-bold uppercase tracking-wide text-mutedSlate">{label}</dt>
    <dd className="mt-0.5 text-sm font-semibold text-ink">{value}</dd>
  </div>;
}

function Editor({ label, title, children }: {
  label: string; title: string; children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="rk-btn-secondary rk-btn-sm" aria-haspopup="dialog"
      onClick={() => setOpen(true)}>
      <Pencil size={13} aria-hidden />{label}
    </button>
    {open && <Drawer title={title} subtitle="Student & Group Details" close={() => setOpen(false)}>
      {children(() => setOpen(false))}
    </Drawer>}
  </>;
}

function NameEditor({ detail, close }: { detail: PanelStudentDetail; close: () => void }) {
  const [previous] = useState(() => detail.proponents.map(p => p.name));
  const [names, setNames] = useState(previous);
  const [save, { isLoading }] = useUpdateProponentsMutation();
  const [error, setError] = useState('');
  return <form className="mt-4 space-y-3" onSubmit={async event => {
    event.preventDefault();
    if (!window.confirm('Save names and restart approvals for the nomination and unfinished defenses?')) return;
    try {
      await save({ id: detail.application.application_id, attempt: detail.research.attempt, names, previous_names: previous }).unwrap();
      toast.success('Proponent names saved. Updated forms are ready for resubmission.');
      close();
    } catch (err) { setError(workflowErrorText(err)); }
  }}>
    {names.map((name, i) => <label className="rk-label block" key={i}>Proponent {i + 1}
      <input className="rk-input mt-1" required maxLength={255} value={name}
        onChange={e => setNames(names.map((n, j) => j === i ? e.target.value : n))} />
    </label>)}
    <p className="text-sm text-mutedSlate">Changes restart approvals for the nomination and unfinished defenses. Completed defenses stay unchanged.</p>
    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    <div className="flex flex-wrap gap-2">
      <button className="rk-btn-primary" disabled={isLoading || names.some(n => !n.trim()) || names.every((n,i) => n.trim() === previous[i])}>Save names</button>
      <button className="rk-btn-secondary" type="button" disabled={isLoading} onClick={close}>Cancel</button>
    </div>
  </form>;
}

function Research({ detail, group, status, changeId }: {
  detail?: PanelStudentDetail; group?: RosterGroup; status: ReactNode; changeId: (id: string) => void;
}) {
  const research = detail?.research;
  const people = detail?.proponents ?? group?.proponents ?? [];
  const lead = people.find(p => p.is_lead)?.name || research?.lead_researcher || group?.lead_researcher || detail?.student.name || group?.student;
  const members = detail?.group_members.filter(member => !detail.proponents.some(p =>
    String(p.user_id) === String(member.user_id) || (p.email && p.email === member.email) || p.name === member.name)) ?? [];
  const names = [...people, ...members].filter(p => p.name !== lead);
  const leader = people.find(p => p.name === lead);
  const roster = group?.faculty_roster ?? detail?.application.faculty_roster ?? [];
  const declined = roster.filter(p => group?.declined.includes(p.faculty_id));
  return <>
    <GroupSummary title={research?.research_title || group?.research_title || ''} stage={research?.stage_label || 'Panel Nomination'}
      context={`Your role: ${detail?.my_role_label || 'Adviser'}`} status={status} committee={roster}
      members={[{name: lead || 'Not listed', is_lead: true, email: leader?.email || detail?.student.email,
        student_number: leader?.student_number || detail?.student.student_number}, ...names]} />
    {declined.map(p => <p key={p.faculty_id} className="text-sm text-danger">{p.name} declined · Replacement needed</p>)}
    {!roster.some(p => p.role !== 'adviser') && <p className="text-sm text-mutedSlate">Panel members have not been assigned yet.</p>}
    <div className="flex flex-wrap gap-2 empty:hidden">
      {detail?.can_edit_names && detail.my_role.startsWith('adviser') &&
      <Editor label="Edit names" title="Edit proponent names" key={detail.research.attempt}>
        {close => <NameEditor detail={detail} close={close} />}
      </Editor>}
      {group && <Editor label="Edit Panel Members" title="Edit Panel Members"
        key={`${group.attempt}:${group.faculty_roster.map(m => m.faculty_id).join()}`}>
        {close => <RosterEditor group={group} cancel={close} saved={saved => {
          close();
          if (!group.nomination_id && saved.nomination_id) changeId(`group-${group.student_id}-${saved.nomination_id}`);
        }} />}
      </Editor>}
    </div>
    <dl className="grid gap-4 empty:hidden sm:grid-cols-2">
      <Field label="Lead contact" value={research?.lead_contactno} />
      <Field label="Documenter" value={research?.documenter} />
      <Field label="Decision reason" value={research?.decision_reason} />
    </dl>
  </>;
}

function Schedule({ detail, adviser }: { detail?: PanelStudentDetail; adviser: boolean }) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const app = detail?.application;
  const schedule = app?.schedule && app.schedule.application_id === app.application_id &&
    app.schedule.stage === app.stage && app.schedule.attempt === app.attempt ? app.schedule : null;
  const editable = adviser && schedule?.can_reschedule;
  return <Panel className={cardClass} title={<Heading icon={CalendarDays}>Defense Schedule</Heading>}
    actions={schedule && <>
      <StatusBadge status={schedule.status} label={schedule.scheduling_status_label} />
      {editable && editingId !== schedule.schedule_id &&
        <button type="button" className="rk-btn-secondary rk-btn-sm" onClick={() => setEditingId(schedule.schedule_id)}>
          <Pencil size={13} aria-hidden />Edit Schedule
        </button>}
    </>}>
    {schedule ? <>
      <dl className="grid gap-4 sm:grid-cols-2">
        <Field label="Date" value={new Date(`${schedule.date}T00:00:00`).toLocaleDateString('en-US', { dateStyle: 'long' })} />
        <Field label="Start time" value={defenseTime(schedule.start_time)} />
        <div className="sm:col-span-2"><Field label="Venue or meeting link" value={schedule.venue_or_link || 'To be confirmed'} /></div>
      </dl>
      {editable && editingId === schedule.schedule_id && <ScheduleActions confirmChange
        onClose={() => setEditingId(null)} schedule={{ ...schedule, can_authorize: false }} />}
    </> : <div className="space-y-2 text-sm text-mutedSlate">
      <p className="font-semibold text-ink">No schedule on record</p>
      <p>{!app || app.status === 'draft' ? 'Scheduling starts after the defense application is submitted.'
        : app.status === 'approved' ? 'No schedule was recorded for this defense.'
        : 'The adviser sets the date, time and venue during endorsement.'}</p>
    </div>}
    {adviser && app?.action === 'adviser_endorse' && !schedule?.can_reschedule &&
      <Link className="rk-btn-primary rk-btn-sm mt-3" href={`/faculty/academic-requests?queue=${app.stage}&request=adviser-${app.application_id}-${app.attempt}`}>
        Schedule &amp; Endorse
      </Link>}
  </Panel>;
}

function HistoryEntry({ stage, label }: { stage: Stage; label: string }) {
  const [open, setOpen] = useState(false);
  const approvals = [
    ...(stage.approval_records ?? []),
    ...(stage.approvals ?? []).map(vote => ({
      record_id: `panel-${vote.approval_id}`, actor_name: vote.panelist, role: 'Panel',
      action: vote.status, attempt: vote.attempt, created_at: vote.decided_at,
      has_signature: vote.has_signature, comments: vote.reason || vote.comments,
    })),
  ].sort((a,b) => (a.created_at ?? '').localeCompare(b.created_at ?? ''));
  const date = stage.schedule?.date || formatDateTime(stage.submitted_at || stage.created_at);
  return <details className="group py-2" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2">
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-brandNavy">{label}</span>
        <span className="block text-xs text-mutedSlate">{date} · Attempt {stage.attempt}</span>
        {stage.panel_count > 0 && <span className="text-xs text-mutedSlate">
          Panel approvals: {stage.panel_approved}/{stage.panel_count}
        </span>}
      </span>
      <StatusBadge status={stage.status} label={stage.approval_status_label} />
      <ChevronDown size={15} className="shrink-0 text-brandNavy group-open:rotate-180" aria-hidden />
    </summary>
    <div className="mt-3 space-y-2 text-xs text-mutedSlate">
      <p className="font-bold text-ink">Approval progress</p>
      {stage.submitted_at && <p>Submitted · {formatDateTime(stage.submitted_at)}</p>}
      {stage.approved_at && <p>Approved · {formatDateTime(stage.approved_at)}</p>}
      {!approvals.length && (stage.approvals || stage.approval_records) && <p>No approvals recorded yet.</p>}
      {approvals.map(record => <p key={record.record_id}>
        <strong>{record.actor_name || record.role}</strong> · {record.action.replace(/_/g, ' ')} · Attempt {record.attempt} · {formatDateTime(record.created_at)}
        {record.has_signature && ' · Signed'} {record.comments}
      </p>)}
      <p className="font-bold text-ink">Schedule history</p>
      {!stage.schedule_history?.length && <p>{stage.schedule ? scheduleSummary(stage.schedule) : 'No schedule recorded.'}</p>}
      {stage.schedule_history?.map(s => <p key={s.schedule_id}>
        {s.superseded ? 'Superseded' : s.scheduling_status_label} · {scheduleSummary(s)} {s.reschedule_reason}
        {s.confirmed_at && ` · Recorded ${formatDateTime(s.confirmed_at)}`}
      </p>)}
      {open && stage.has_revisions && <RevisionVerificationCard applicationID={stage.application_id} />}
    </div>
  </details>;
}

function DefenseHistory({ detail }: { detail?: PanelStudentDetail }) {
  const stages = new Map<string, Stage[]>(['Concept Defense', 'Proposal Defense', 'Final Defense'].map(label => [label, []]));
  for (const stage of detail?.defense_history ?? []) {
    if (!stages.has(stage.stage_label)) stages.set(stage.stage_label, []);
    stages.get(stage.stage_label)?.push(stage);
  }
  return <Panel id="history" className={cardClass} title={<Heading icon={History}>Defense History</Heading>}>
    <ol className="ml-1.5 space-y-3 border-l border-brandBorder pl-5">
      {Array.from(stages, ([label, entries]) => <li key={label} className="relative">
        <span className={`absolute -left-[26px] top-3.5 h-2.5 w-2.5 rounded-full ring-4 ring-white ${entries.length ? 'bg-brandGold' : 'bg-brandBorder'}`} />
        {entries.length !== 1 && <p className="py-2 text-sm font-semibold text-mutedSlate">{label}
          {!entries.length && <span className="ml-2 text-xs font-normal">No submission</span>}</p>}
        {entries.map(stage => <HistoryEntry key={stage.application_id} stage={stage}
          label={entries.length === 1 ? label : `Application ${stage.application_id}`} />)}
      </li>)}
    </ol>
  </Panel>;
}

export default function StudentDrawer({ id: selected, facultyId, close }: { id: string; facultyId?: string; close: () => void }) {
  const [id, changeId] = useState(selected);
  const initial = facultyId ? null : /^group-(\d+)-(new|\d+)$/.exec(id);
  const applicationId = Number(id);
  const validId = Number.isInteger(applicationId) && applicationId > 0;
  const personal = useGetPanelStudentDetailQuery(applicationId, {
    skip: !!facultyId || !validId, refetchOnMountOrArgChange: true, pollingInterval: 30000,
  });
  const directory = useGetDirectoryGroupQuery({ facultyId: facultyId || '', id }, {
    skip: !facultyId, refetchOnMountOrArgChange: true, pollingInterval: 30000,
  });
  const { isFetching, isError, error, refetch } = facultyId ? directory : personal;
  const detail = facultyId ? directory.currentData?.detail : personal.currentData;
  const adviser = !facultyId && (!!initial || !!detail?.my_role.startsWith('adviser'));
  const studentId = initial ? Number(initial[1]) : detail?.student.user_id;
  const nomination = initial ? initial[2] : String(detail?.nomination_id);
  const groups = useGetRosterGroupsQuery(studentId ?? undefined, {
    skip: !adviser || !studentId || (!initial && !detail?.nomination_id), refetchOnMountOrArgChange: true,
  });
  const group = adviser && !groups.isError ? groups.currentData?.find(g =>
    g.student_id === studentId && String(g.nomination_id ?? 'new') === nomination) : undefined;
  const research = detail?.research;
  const status = research?.status ?? group?.status ?? '';
  const loading = initial ? groups.isFetching && !group : isFetching && !detail;
  return <Drawer title={facultyId ? 'Research Group Details' : 'Student & Group Details'}
    subtitle={research?.department || group?.department || 'Research groups'} close={close}>
    {loading ? <ActionSpinner label="Loading student details" /> : isError || (!detail && !group) ?
      <Notice tone="error" title="Research group unavailable."
        message={isError ? workflowErrorText(error) : 'This group is unavailable to your account.'}
        onRetry={initial && studentId ? groups.refetch : facultyId || validId ? refetch : undefined} /> :
      facultyId && directory.currentData ? <GroupDetails {...directory.currentData} /> : <>
          <Research detail={detail} group={group} changeId={changeId}
            status={<StatusBadge status={status} label={status === 'awaiting_submission' || (initial && status === 'draft') ? 'Awaiting Nomination' : undefined} />} />
          <Schedule detail={detail} adviser={adviser} />
          <DefenseHistory detail={detail} />
      </>}
  </Drawer>;
}
