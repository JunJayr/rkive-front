'use client';

import Link from 'next/link';
import { defenseTime } from '@/components/common/workflow/schedule';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, BookOpen, CalendarDays, ChevronDown, History, Pencil, Users, type LucideIcon } from 'lucide-react';
import { toast } from 'react-toastify';
import PanelSidebar from '@/components/common/panel/Sidebar';
import { GroupDetails } from '@/components/common/faculty/GroupDetails';
import { RosterEditor } from '@/components/common/workflow/ManagePanelRoster';
import { ScheduleActions, scheduleSummary } from '@/components/common/workflow/DefenseScheduleFields';
import { RevisionVerificationCard } from '@/components/common/academic/AcademicWorkflowTools';
import { ActionSpinner, Notice, StatusBadge } from '@/components/common/Feedback';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Panel from '@/components/common/workflow/Panel';
import { formatDateTime, workflowErrorText } from '@/components/common/workflow/errors';
import {
  useGetPanelStudentDetailQuery, useGetDirectoryGroupQuery, useGetRosterGroupsQuery, useUpdateProponentsMutation,
  type PanelStudentDetail, type RosterGroup,
} from '@/redux/features/authApiSlice';

type Stage = PanelStudentDetail['defense_history'][number];

// Share header and body tracks across each pair, even when actions wrap.
const cardClass = 'h-full min-w-0 [&>div:first-child]:items-center lg:row-span-2 lg:grid lg:grid-rows-subgrid lg:gap-y-0';

function Heading({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return <span className="flex items-center gap-2"><Icon size={18} aria-hidden />{children}</span>;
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
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="rk-btn-secondary rk-btn-sm" aria-haspopup="dialog"
      onClick={() => { setOpen(true); dialog.current?.showModal(); }}>
      <Pencil size={13} aria-hidden />{label}
    </button>
    <dialog ref={dialog} aria-label={title} onClose={() => setOpen(false)}
      className="m-auto max-h-[90dvh] w-[94vw] max-w-2xl overflow-y-auto rounded-xl bg-white p-5 text-ink shadow-xl backdrop:bg-brandNavy/50 sm:p-6">
      <h2 className="rk-panel-title">{title}</h2>
      {open && children(() => dialog.current?.close())}
    </dialog>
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

function Research({ detail, group }: { detail?: PanelStudentDetail; group?: RosterGroup }) {
  const research = detail?.research;
  const people = detail?.proponents ?? group?.proponents ?? [];
  const lead = people.find(p => p.is_lead)?.name || research?.lead_researcher || group?.lead_researcher || detail?.student.name || group?.student;
  const members = detail?.group_members.filter(member => !detail.proponents.some(p =>
    String(p.user_id) === String(member.user_id) || (p.email && p.email === member.email) || p.name === member.name)) ?? [];
  const names = [...people, ...members].filter(p => p.name !== lead);
  const leader = people.find(p => p.name === lead);
  return <Panel className={cardClass} title={<Heading icon={BookOpen}>Research Information</Heading>}
    actions={detail?.can_edit_names && detail.my_role.startsWith('adviser') &&
      <Editor label="Edit names" title="Edit proponent names" key={detail.research.attempt}>
        {close => <NameEditor detail={detail} close={close} />}
      </Editor>}>
    <dl className="grid gap-4 sm:grid-cols-2">
      <div>
        <dt className="text-[11px] font-bold uppercase tracking-wide text-mutedSlate">Lead researcher</dt>
        <dd className="mt-1 text-sm font-semibold text-ink">{lead || 'Not listed'}</dd>
        <dd className="text-xs text-mutedSlate">{[leader?.email || detail?.student.email, leader?.student_number || detail?.student.student_number, research?.lead_contactno].filter(Boolean).join(' · ')}</dd>
      </div>
      <div>
        <dt className="text-[11px] font-bold uppercase tracking-wide text-mutedSlate">Other proponents</dt>
        <dd className="mt-1 space-y-2 text-sm text-ink">
          {names.length ? names.map((person, i) => <div key={i}>
            <p className="font-semibold">{person.name}</p>
            <p className="text-xs text-mutedSlate">{[person.email, 'student_number' in person && person.student_number].filter(Boolean).join(' · ')}</p>
          </div>) : 'None listed'}
        </dd>
      </div>
      <Field label="Documenter" value={research?.documenter} />
      <Field label="Decision reason" value={research?.decision_reason} />
    </dl>
  </Panel>;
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

function Members({ group, detail }: { group?: RosterGroup; detail?: PanelStudentDetail }) {
  const router = useRouter();
  const roster = group?.faculty_roster ?? detail?.application.faculty_roster ?? [];
  return <Panel className={cardClass} title={<Heading icon={Users}>Adviser &amp; Panel Members</Heading>}
    actions={group && <Editor label="Edit Panel Members" title="Edit Panel Members"
      key={`${group.attempt}:${group.faculty_roster.map(m => m.faculty_id).join()}`}>
      {close => <RosterEditor group={group} cancel={close} saved={saved => {
        close();
        if (!group.nomination_id && saved.nomination_id) router.replace(`/faculty/students/group-${group.student_id}-${saved.nomination_id}`);
      }} />}
    </Editor>}>
    <ul className="-my-2 divide-y divide-brandBorder/70">
      {roster.map(person => <li className="flex items-center justify-between gap-3 py-2.5" key={person.faculty_id}>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink">{person.name}</p>
          <p className="text-xs text-mutedSlate">{person.department || 'Department unavailable'}</p>
          {group?.declined.includes(person.faculty_id) && <p className="text-xs text-danger">Declined · Replacement needed</p>}
        </div>
        <span className="rounded-md bg-brandNavy-50 px-2 py-1 text-xs font-semibold text-brandNavy">
          {person.role === 'adviser' ? 'Adviser' : person.role === 'panel_chair' ? 'Chair' : 'Member'}
        </span>
      </li>)}
    </ul>
    {!roster.some(p => p.role !== 'adviser') && <p className="mt-4 text-sm text-mutedSlate">Panel members have not been assigned yet.</p>}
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

export default function PanelStudentDetailPage() {
  const { id, facultyId } = useParams<{ id: string; facultyId?: string }>();
  const filters = useSearchParams();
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
  return <DashboardShell sidebar={<PanelSidebar />} notificationsHref="/faculty/notifications" dashboardHref="/faculty/dashboard">
    <Link href={facultyId ? { pathname: `/faculty/directory/${encodeURIComponent(facultyId)}`, search: filters.toString() } : '/faculty/students'} className="rk-btn-secondary rk-btn-sm mb-4">
      <ArrowLeft size={14} aria-hidden /> Back to {facultyId ? 'Research Groups' : 'Assigned Students'}
    </Link>
    {loading ? <ActionSpinner label="Loading student details" /> : isError || (!detail && !group) ?
      <Notice tone="error" title="Research group unavailable."
        message={isError ? workflowErrorText(error) : 'This group is unavailable to your account.'}
        onRetry={initial && studentId ? groups.refetch : facultyId || validId ? refetch : undefined} /> :
      facultyId && directory.currentData ? <div className="mx-auto max-w-2xl space-y-5 rounded-xl border border-brandBorder bg-white p-5 [overflow-wrap:anywhere]">
        <h1 className="font-serif text-2xl font-bold text-brandNavy">Research Group Details</h1>
        <p className="text-sm text-mutedSlate">{research?.department}</p>
        <GroupDetails {...directory.currentData} />
      </div> : <div className="[overflow-wrap:anywhere]">
        <DashboardHeader eyebrow={`${research?.stage_label || 'Panel Nomination'} · ${research?.department || group?.department || 'No department'}`}
          title={research?.research_title || group?.research_title || 'Untitled research'}
          subtitle={`${facultyId ? directory.currentData?.faculty_name : 'Your role'}: ${detail?.my_role_label || (adviser ? 'Adviser' : 'Panel')}`}>
          <StatusBadge status={status} label={status === 'awaiting_submission' || (initial && status === 'draft') ? 'Awaiting Nomination' : undefined} />
        </DashboardHeader>
        <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
          <Research detail={detail} group={group} />
          <Schedule detail={detail} adviser={adviser} />
          <Members group={group} detail={detail} />
          <DefenseHistory detail={detail} />
        </div>
      </div>}
  </DashboardShell>;
}
