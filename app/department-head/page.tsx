'use client';

import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ClipboardList, Layers, Search, ShieldCheck } from 'lucide-react';
import { toast } from 'react-toastify';

import {
  useGetUserProfileQuery, useGetFacultyQuery,
  useGetApplicationsQuery,
  useAssignPanelistMutation,
  useRemovePanelistMutation, useUnlockPanelCorrectionMutation,
  useProposeScheduleMutation, useConfirmScheduleMutation,
  type PanelAssignment,
} from '@/redux/features/authApiSlice';
import DepartmentHeadSidebar from '@/components/common/department-head/Sidebar';
import { DepartmentClearanceCard } from '@/components/common/academic/AcademicWorkflowTools';
import { StatusBadge } from '@/components/common/Feedback';
import ApprovalProgress from '@/components/common/workflow/ApprovalProgress';
import { DhRecommendCard } from '@/components/common/workflow/ApprovalActions';
import { DepartmentHeadNominationReviews } from '@/components/common/workflow/NominationReviews';
import {
  PanelRegistrationReviewQueue,
  StudentRegistrationReviewQueue,
} from '@/components/common/workflow/Registrations';
import ScheduleCalendar from '@/components/common/workflow/ScheduleCalendar';
import DataTable from '@/components/common/workflow/DataTable';
import StatCard from '@/components/common/workflow/StatCard';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Panel from '@/components/common/workflow/Panel';
import NotificationsList from '@/components/common/workflow/NotificationsList';
import { workflowErrorText } from '@/components/common/workflow/errors';

export default function DepartmentHeadPage() {
  const { data: profile } = useGetUserProfileQuery();
  const { data: faculty } = useGetFacultyQuery();
  const scope = profile?.account_type === 'admin' ? 'all' : 'department';
  const { data: applications, refetch: refetchApps } = useGetApplicationsQuery({ scope: scope as 'all' | 'department' });

  const [assignPanelist] = useAssignPanelistMutation();
  const [removePanelist] = useRemovePanelistMutation();
  const [unlockPanel] = useUnlockPanelCorrectionMutation();
  const [proposeSchedule] = useProposeScheduleMutation();
  const [confirmSchedule] = useConfirmScheduleMutation();

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [appQuery, setAppQuery] = useState('');
  const [facultyId, setFacultyId] = useState('');
  const [position, setPosition] = useState('panel1');
  const [replaceId, setReplaceId] = useState('');
  const [scheduleForm, setScheduleForm] = useState({ date: '', start_time: '', end_time: '', venue_or_link: '' });
  const [busy, setBusy] = useState(false);

  const filteredApplications = useMemo(() => {
    const q = appQuery.trim().toLowerCase();
    const list = applications ?? [];
    if (!q) return list;
    return list.filter((a) =>
      [a.research_title, a.lead_researcher, a.department, a.status, a.stage_label]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [applications, appQuery]);

  const selected = useMemo(
    () => applications?.find((a) => a.application_id === selectedId) || applications?.[0] || null,
    [applications, selectedId]
  );

  useEffect(() => {
    if (!selectedId && applications?.length) setSelectedId(applications[0].application_id);
  }, [applications, selectedId]);

  // Keep the detail pane on a visible result while searching.
  useEffect(() => {
    if (appQuery.trim() && filteredApplications.length && !filteredApplications.some((a) => a.application_id === selectedId)) {
      setSelectedId(filteredApplications[0].application_id);
    }
  }, [appQuery, filteredApplications, selectedId]);

  const selectedSchedule = selected?.schedule;
  useEffect(() => {
    if (selectedSchedule) {
      setScheduleForm({
        date: selectedSchedule.date,
        start_time: selectedSchedule.start_time,
        end_time: selectedSchedule.end_time,
        venue_or_link: selectedSchedule.venue_or_link,
      });
    } else {
      setScheduleForm({ date: '', start_time: '', end_time: '', venue_or_link: '' });
    }
  }, [selectedSchedule]);

  const run = async (action: () => Promise<void>, success: string) => {
    setBusy(true);
    try {
      await action();
      toast.success(success);
      refetchApps();
    } catch (error) {
      toast.error(workflowErrorText(error));
    } finally {
      setBusy(false);
    }
  };

  const activePanel = selected?.panel || [];
  const declined = activePanel.filter((a) => a.response === 'declined');
  const availableFaculty = faculty?.filter((f) => !activePanel.some((a) => a.faculty_id === f.facultyID)) || [];

  const assign = () => {
    if (!selected || !facultyId) return;
    run(async () => {
      await assignPanelist({
        applicationID: selected.application_id,
        faculty_id: Number(facultyId),
        position,
        replace_assignment_id: replaceId ? Number(replaceId) : undefined,
      }).unwrap();
      setFacultyId('');
      setReplaceId('');
    }, 'Panelist assignment saved.');
  };

  const remove = (assignment: PanelAssignment) => {
    if (!selected) return;
    run(async () => {
      await removePanelist({ applicationID: selected.application_id, assignmentID: assignment.assignment_id }).unwrap();
    }, 'Panelist removed.');
  };

  const unlock = () => {
    if (!selected) return;
    run(async () => {
      await unlockPanel(selected.application_id).unwrap();
    }, 'Panel unlocked for correction. Make changes before submission.');
  };

  const saveSchedule = () => {
    if (!selected) return;
    run(async () => {
      await proposeSchedule({
        applicationID: selected.application_id,
        ...scheduleForm,
        schedule_id: selected.schedule?.schedule_id,
      }).unwrap();
    }, 'Schedule saved.');
  };

  const confirm = () => {
    if (!selected?.schedule) return;
    run(async () => {
      await confirmSchedule(selected.schedule!.schedule_id).unwrap();
    }, 'Schedule confirmed.');
  };

  return (
    <DashboardShell
      sidebar={<DepartmentHeadSidebar />}
      notificationsHref="/department-head#notifications"
      dashboardHref="/department-head"
    >
      <DashboardHeader
        eyebrow="Department administration"
        title="Department Head Portal"
        subtitle={`Coordinate defense panels and schedules for ${profile?.department || 'your department'}. Registration reviews, nominations, panel assignments and recommendations are scoped to your department.`}
      />

      <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Department statistics">
        <StatCard label="Total applications" value={(applications ?? []).length} icon={Layers} tone="navy" detail={profile?.department || 'Your department'} href="#applications" />
        <StatCard label="In panel review" value={(applications ?? []).filter((a) => a.status === 'panel_review').length} icon={ClipboardList} tone="gold" detail="Awaiting panel / your recommendation" href="#applications" />
        <StatCard label="Awaiting Dean" value={(applications ?? []).filter((a) => a.status === 'recommended').length} icon={ShieldCheck} tone="navy" detail="Recommended for final approval" href="#applications" />
        <StatCard label="Schedules on record" value={(applications ?? []).filter((a) => a.schedule).length} icon={CalendarDays} tone="navy" detail="Proposed or confirmed" href="#schedule-calendar" />
      </section>

      <section id="student-registrations" className="mb-6">
        <StudentRegistrationReviewQueue />
      </section>

      <section id="panel-registrations" className="mb-6">
        <PanelRegistrationReviewQueue />
      </section>

      <section id="nominations" className="mb-6">
        <DepartmentHeadNominationReviews />
      </section>

      <Panel
        id="applications"
        title="Defense applications & panels"
        description="Select an application to manage its panel, recommendation and schedule. Adviser endorsement and panel decisions remain with their assigned reviewers."
        className="mb-6"
        padded={false}
      >
        <div className="grid lg:grid-cols-[300px_minmax(0,1fr)]">
          <div className="border-b border-brandBorder p-4 lg:border-b-0 lg:border-r">
            <div className="relative mb-3">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mutedSlate" aria-hidden />
              <input
                type="search"
                value={appQuery}
                onChange={(e) => setAppQuery(e.target.value)}
                placeholder="Search title, researcher, status…"
                aria-label="Search defense applications"
                className="rk-input !pl-9"
              />
            </div>
            <div className="rk-scroll max-h-[32rem] space-y-2 overflow-y-auto pr-1">
              {filteredApplications.map((app) => (
                <button
                  key={app.application_id}
                  type="button"
                  onClick={() => setSelectedId(app.application_id)}
                  aria-pressed={selected?.application_id === app.application_id}
                  className={`w-full rounded-lg border p-3 text-left transition ${
                    selected?.application_id === app.application_id
                      ? 'border-brandNavy bg-brandNavy-50'
                      : 'border-brandBorder bg-white hover:border-brandNavy-200'
                  }`}
                >
                  <p className="line-clamp-2 text-[13px] font-bold text-ink">{app.research_title || 'Untitled'}</p>
                  <p className="mt-1 text-xs text-mutedSlate">{app.stage_label} · {app.lead_researcher || '—'}</p>
                  <span className="mt-2 block"><StatusBadge status={app.status} /></span>
                </button>
              ))}
              {!filteredApplications.length && (
                <p className="px-1 py-6 text-center text-sm text-mutedSlate">
                  {appQuery ? 'No applications match your search.' : 'No applications in this department yet.'}
                </p>
              )}
            </div>
          </div>

          <div className="min-w-0 space-y-5 p-5 sm:p-6">
            {selected ? (
              <>
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-sans text-base font-bold text-ink">{selected.research_title || 'Untitled research'}</h3>
                      <p className="mt-1 text-xs text-mutedSlate">
                        {selected.stage_label} · Attempt {selected.attempt} · {selected.department || '—'} · Lead: {selected.lead_researcher || '—'}
                      </p>
                    </div>
                    <StatusBadge status={selected.status} />
                  </div>
                  {!!selected.submit_blockers?.length && (
                    <ul className="mt-3 list-disc space-y-1 rounded-lg border border-danger/25 bg-danger/10 px-4 py-3 pl-8 text-xs leading-5 text-[#9c2b2b]">
                      {selected.submit_blockers.map((reason) => <li key={reason}>{reason}</li>)}
                    </ul>
                  )}
                  {!!selected.decision_reason && !['recommended', 'approved'].includes(selected.status) && (
                    <p className="mt-2 text-xs font-semibold text-[#9c2b2b]">Decision: {selected.decision_reason}</p>
                  )}
                </div>

                <ApprovalProgress application={selected} />

                <DhRecommendCard application={selected} />

                <p className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-xs leading-5 text-[#7c4a08]">
                  Panel replacement: declined invitations above must be replaced before final approval.
                  Changing the panel after Adviser endorsement invalidates that endorsement — the
                  application returns to the Adviser for renewed endorsement and new panel reviews
                  (previous decisions stay in history). Use correction/unlock only before submission
                  when the panel is locked.
                </p>

                <div>
                  <h4 className="rk-panel-title mb-3 font-sans !text-sm">Assign panel member</h4>
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="min-w-52 flex-1">
                      <label htmlFor="dh-faculty" className="rk-label">Panel / Adviser member</label>
                      <select id="dh-faculty" value={facultyId} onChange={(e) => setFacultyId(e.target.value)} className="rk-input">
                        <option value="">Choose member…</option>
                        {availableFaculty.map((f) => <option key={f.facultyID} value={f.facultyID}>{f.name} — {f.department || 'No dept'}</option>)}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="dh-position" className="rk-label">Position</label>
                      <select id="dh-position" value={position} onChange={(e) => setPosition(e.target.value)} className="rk-input">
                        <option value="panel_chair">Panel Chair</option>
                        <option value="panel1">Member 1</option>
                        <option value="panel2">Member 2</option>
                        <option value="panel3">Member 3</option>
                        <option value="extra">Additional Member</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="dh-replace" className="rk-label">Replaces (declined)</label>
                      <select id="dh-replace" value={replaceId} onChange={(e) => setReplaceId(e.target.value)} className="rk-input">
                        <option value="">New assignment</option>
                        {declined.map((a) => <option key={a.assignment_id} value={a.assignment_id}>Replace {a.name}</option>)}
                      </select>
                    </div>
                    <button type="button" onClick={assign} disabled={busy || !facultyId} className="rk-btn-primary disabled:opacity-50">Assign</button>
                    {selected.panel_locked && (
                      <button type="button" onClick={unlock} disabled={busy} className="rk-btn-amber disabled:opacity-50">
                        Unlock for correction
                      </button>
                    )}
                  </div>
                </div>

                <DataTable headers={['Panelist', 'Position', 'Response', 'Reason', '']} caption="Panel assignments">
                  {activePanel.map((a) => (
                    <tr key={a.assignment_id}>
                      <td className="font-semibold text-ink">{a.name}</td>
                      <td>{a.position_label}</td>
                      <td><StatusBadge status={a.response} /></td>
                      <td className="text-xs text-mutedSlate">{a.response_reason || '—'}</td>
                      <td className="text-right">
                        <button type="button" onClick={() => remove(a)} disabled={busy} className="text-xs font-semibold text-danger hover:underline disabled:opacity-50">Remove</button>
                      </td>
                    </tr>
                  ))}
                  {!activePanel.length && <tr><td colSpan={5} className="text-center text-mutedSlate">No panelists assigned yet.</td></tr>}
                </DataTable>

                {!!selected.panel_history?.length && (
                  <details className="rounded-xl border border-brandBorder px-4 py-3 text-sm">
                    <summary className="cursor-pointer font-sans text-[13px] font-semibold text-ink">Response history ({selected.panel_history.length})</summary>
                    <ul className="mt-3 space-y-1.5 text-xs text-mutedSlate">
                      {selected.panel_history.map((h) => (
                        <li key={h.assignment_id} className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-ink">{h.name}</span> — {h.position_label} — <StatusBadge status={h.response} withDot={false} />
                          {h.response_reason ? <span>({h.response_reason})</span> : ''}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </>
            ) : (
              <p className="py-10 text-center text-sm text-mutedSlate">Select an application to manage its panel and schedule.</p>
            )}
          </div>
        </div>
      </Panel>

      <section id="schedule-calendar" className="mb-6">
        <ScheduleCalendar
          schedules={(applications ?? []).flatMap((a) => (a.schedule ? [a.schedule] : []))}
          title="Department defense schedule calendar"
          emptyText="No defense schedules in your department yet."
        />
      </section>

      <Panel
        id="schedules"
        title="Defense schedule management"
        description={selected ? `Schedule for the selected application: ${selected.research_title || 'Untitled'}` : 'Select an application first.'}
        className="mb-6"
      >
        {!selected ? (
          <p className="text-sm text-mutedSlate">Select an application first.</p>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="dh-sched-date" className="rk-label">Date</label>
                <input id="dh-sched-date" type="date" value={scheduleForm.date} onChange={(e) => setScheduleForm({ ...scheduleForm, date: e.target.value })} className="rk-input" />
              </div>
              <div>
                <label htmlFor="dh-sched-venue" className="rk-label">Venue or meeting link</label>
                <input id="dh-sched-venue" placeholder="Venue or meeting link" value={scheduleForm.venue_or_link} onChange={(e) => setScheduleForm({ ...scheduleForm, venue_or_link: e.target.value })} className="rk-input" />
              </div>
              <div>
                <label htmlFor="dh-sched-start" className="rk-label">Start time</label>
                <input id="dh-sched-start" type="time" value={scheduleForm.start_time} onChange={(e) => setScheduleForm({ ...scheduleForm, start_time: e.target.value })} className="rk-input" />
              </div>
              <div>
                <label htmlFor="dh-sched-end" className="rk-label">End time</label>
                <input id="dh-sched-end" type="time" value={scheduleForm.end_time} onChange={(e) => setScheduleForm({ ...scheduleForm, end_time: e.target.value })} className="rk-input" />
              </div>
              <button type="button" onClick={saveSchedule} disabled={busy} className="rk-btn-primary disabled:opacity-50 sm:col-span-2">Save schedule</button>
            </div>
            <div className="rounded-xl border border-brandBorder bg-brandSurface/60 p-4 text-sm">
              <p className="rk-panel-title font-sans !text-sm">Current schedule</p>
              {selected.schedule ? (
                <>
                  <p className="mt-2 font-semibold text-ink">{selected.schedule.stage_label} · <StatusBadge status={selected.schedule.status} /></p>
                  <p className="mt-1.5 text-[13px] text-mutedSlate">{selected.schedule.date} · {selected.schedule.start_time}–{selected.schedule.end_time}</p>
                  <p className="text-[13px] text-mutedSlate">{selected.schedule.venue_or_link}</p>
                  {!!selected.schedule.conflicts?.length && (
                    <ul className="mt-3 list-disc space-y-1 pl-5 text-xs leading-5 text-[#9c2b2b]">
                      {selected.schedule.conflicts.map((c) => <li key={c.schedule_id}>{c.stage_label} {c.group} on {c.date} {c.start_time}-{c.end_time} ({c.conflicting_panelists.join(', ')})</li>)}
                    </ul>
                  )}
                  {selected.schedule.status !== 'confirmed' && (
                    <button type="button" onClick={confirm} disabled={busy} className="rk-btn-success rk-btn-sm mt-4 disabled:opacity-50">Confirm schedule</button>
                  )}
                </>
              ) : <p className="mt-2 text-[13px] text-mutedSlate">No schedule proposed for this attempt.</p>}
            </div>
          </div>
        )}
      </Panel>

      <Panel
        id="clearance"
        title="Departmental clearance"
        description="Clearance is limited to applications in your department and requires all revision items to be panel-verified first."
        className="mb-6"
      >
        {selected ? (
          <DepartmentClearanceCard applicationID={selected.application_id} />
        ) : (
          <p className="text-sm text-mutedSlate">Select an application first.</p>
        )}
      </Panel>

      <section id="notifications">
        <NotificationsList limit={6} />
      </section>
    </DashboardShell>
  );
}
