'use client';

import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ClipboardList, Layers, Search, ShieldCheck } from 'lucide-react';
import { toast } from 'react-toastify';
import { useAppSelector } from '@/redux/hooks';
import { hasRole } from '@/constants/rbac';

import {
  useGetUserProfileQuery, useGetFacultyQuery,
  useGetApplicationsQuery, useGetApplicationQuery,
  useAssignPanelistMutation,
  useUnlockPanelCorrectionMutation,
} from '@/redux/features/authApiSlice';
import { StatusBadge } from '@/components/common/Feedback';
import ApprovalProgress from '@/components/common/workflow/ApprovalProgress';
import { DhRecommendCard } from '@/components/common/workflow/ApprovalActions';
import { Documents } from '@/components/common/workflow/ReviewContent';
import { DepartmentHeadNominationReviews } from '@/components/common/workflow/NominationReviews';
import {
  PanelRegistrationReviewQueue,
  PendingPanelRegistrationQueue,
  StudentRegistrationReviewQueue,
} from '@/components/common/workflow/Registrations';
import { FacultySelector } from '@/components/common/workflow/FacultySelector';
import ManagePanelRoster from '@/components/common/workflow/ManagePanelRoster';
import AssignmentManager from '@/components/common/workflow/AssignmentManager';
import ScheduleCalendar from '@/components/common/workflow/ScheduleCalendar';
import StatCard from '@/components/common/workflow/StatCard';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import Panel from '@/components/common/workflow/Panel';
import { workflowErrorText } from '@/components/common/workflow/errors';

export function DepartmentHeadContent({ page = '', initialId = null }: { page?: string; initialId?: number | null }) {
  const { data: profile } = useGetUserProfileQuery();
  const panel = useAppSelector(state => hasRole(state.auth.roles, 'panel'));
  const { data: faculty } = useGetFacultyQuery(undefined, { skip: page !== 'applications' });
  const { data: applications, refetch: refetchApps, isLoading, isError } = useGetApplicationsQuery(
    { scope: 'department' }, { pollingInterval: 30000, refetchOnMountOrArgChange: true },
  );

  const [assignPanelist] = useAssignPanelistMutation();
  const [unlockPanel] = useUnlockPanelCorrectionMutation();

  const [selectedId, setSelectedId] = useState(initialId);
  const [appQuery, setAppQuery] = useState('');
  const [facultyId, setFacultyId] = useState('');
  const [assignmentReason, setAssignmentReason] = useState('');
  const [position, setPosition] = useState('panel1');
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

  const active = filteredApplications.find(a => a.application_id === selectedId) ?? filteredApplications[0];
  const { currentData: detail } = useGetApplicationQuery(active?.application_id ?? 0, {
    skip: !active || page !== 'applications', pollingInterval: 30000, refetchOnMountOrArgChange: true,
  });
  const selected = detail ?? active;

  useEffect(() => {
    if (!selectedId && applications?.length) setSelectedId(applications[0].application_id);
  }, [applications, selectedId]);

  // Keep the detail pane on a visible result while searching.
  useEffect(() => {
    if (appQuery.trim() && filteredApplications.length && !filteredApplications.some((a) => a.application_id === selectedId)) {
      setSelectedId(filteredApplications[0].application_id);
    }
  }, [appQuery, filteredApplications, selectedId]);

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
  const awaitingNomination = selected?.nomination_id
    && selected.stage_gate?.missing?.includes('panel_nomination');
  const availableFaculty = faculty?.filter((f) => !activePanel.some((a) => a.faculty_id === f.facultyID)) || [];

  const assign = () => {
    if (!selected || !facultyId) return;
    run(async () => {
      await assignPanelist({
        applicationID: selected.application_id,
        faculty_id: Number(facultyId),
        reason: assignmentReason.trim(),
        position,
      }).unwrap();
      setFacultyId('');
      setAssignmentReason('');
    }, 'Panelist assignment saved.');
  };

  const unlock = () => {
    if (!selected) return;
    run(async () => {
      await unlockPanel(selected.application_id).unwrap();
    }, 'Panel unlocked for correction. Make changes before submission.');
  };

  return (
    <>
      {!page && <>
      <DashboardHeader
        eyebrow="Department administration"
        title="Department Head Portal"
        subtitle={`Coordinate defense panels and schedules for ${profile?.department || 'your department'}. Registration reviews, nominations, panel assignments and recommendations are scoped to your department.`}
      />

      <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Department statistics">
        <StatCard label="Total applications" value={(applications ?? []).length} icon={Layers} tone="navy" detail={profile?.department || 'Your department'} href="/faculty/applications" />
        <StatCard label="In panel review" value={(applications ?? []).filter((a) => a.status === 'panel_review').length} icon={ClipboardList} tone="gold" detail="Awaiting panel / your recommendation" href="/faculty/applications" />
        <StatCard label="Awaiting Dean" value={(applications ?? []).filter((a) => a.status === 'recommended').length} icon={ShieldCheck} tone="navy" detail="Recommended for final approval" href="/faculty/applications" />
        <StatCard label="Schedules on record" value={(applications ?? []).filter((a) => a.schedule?.published).length} icon={CalendarDays} tone="navy" detail="Fully approved" href="/faculty/schedules" />
      </section>
      </>}
      {page === 'student-registrations' && <StudentRegistrationReviewQueue includeApplications={panel} />}
      {(page === 'applications' || page === 'schedules') && isLoading && <p role="status">Loading applications…</p>}
      {isError && <button className="rk-link mb-4" onClick={() => refetchApps()}>Could not load applications. Retry</button>}
      {page === 'panel-registrations' && <PanelRegistrationReviewQueue />}
      {page === 'pending-panel-registrations' && <PendingPanelRegistrationQueue />}
      {page === 'nominations' && <><ManagePanelRoster /><DepartmentHeadNominationReviews /></>}
      {page === 'applications' && <>
      <Panel
        id="applications"
        title="Defense applications & panels"
        description="Select an application to manage its panel and recommendation and view the schedule. Adviser endorsement and panel decisions remain with their assigned reviewers."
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

                {awaitingNomination ? <p className="text-sm text-mutedSlate">
                  Manage the roster on the Nominations page. Changes restart required approvals.
                </p> : <>
                <p className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-xs leading-5 text-[#7c4a08]">
                  Panel replacement: declined invitations above must be replaced before final approval.
                  Changing the panel after Adviser endorsement invalidates that endorsement — the
                  application returns to the Adviser for renewed endorsement and new panel reviews
                  (previous decisions stay in history). Use correction/unlock only before submission
                  when the panel is locked.
                </p>

                <div>
                  <h4 className="rk-panel-title mb-3 font-sans !text-sm">Add panel member</h4>
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="min-w-52 flex-1">
                      <label htmlFor="dh-faculty" className="rk-label">Panel / Adviser member</label>
                      <FacultySelector
                        id="dh-faculty"
                        faculty={availableFaculty}
                        value={facultyId}
                        onChange={setFacultyId}
                        department={selected.department}
                        placeholder="Choose member…"
                      />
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
                    <label className="rk-label">Reason for assignment
                      <input className="rk-input" value={assignmentReason} onChange={e => setAssignmentReason(e.target.value)} />
                    </label>
                    <button type="button" onClick={assign} disabled={busy || !facultyId || !assignmentReason.trim()} className="rk-btn-primary disabled:opacity-50">Assign</button>
                    {selected.panel_locked && (
                      <button type="button" onClick={unlock} disabled={busy} className="rk-btn-amber disabled:opacity-50">
                        Unlock for correction
                      </button>
                    )}
                  </div>
                </div>

                </>}
                <AssignmentManager
                  mode="application"
                  applicationId={selected.application_id}
                  department={selected.department}
                  assignments={activePanel.map((a) => ({
                    assignmentId: a.assignment_id,
                    role: a.position,
                    label: a.position_label,
                    facultyId: a.faculty_id,
                    name: a.name,
                    response: a.response,
                    note: a.response_reason || undefined,
                  }))}
                  canDirectReplace={!awaitingNomination}
                  canReplaceAdviser={!selected.nomination_id && !awaitingNomination}
                  canRequest={false}
                  onChanged={() => refetchApps()}
                />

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
      </>}
      {page === 'schedules' && <>
      <section id="schedule-calendar" className="mb-6">
        <ScheduleCalendar
          schedules={(applications ?? []).flatMap((a) => (a.schedule?.published ? [a.schedule] : []))}
          title="Department defense schedule calendar"
          emptyText="No defense schedules in your department yet."
        />
      </section>
      <label className="rk-label mb-5 block">Defense application
        <select className="rk-input mt-1" value={selected?.application_id ?? ''} onChange={e => setSelectedId(Number(e.target.value))}>
          {applications?.map(app => <option key={app.application_id} value={app.application_id}>
            {app.stage_label} · {app.research_title} · {app.lead_researcher}
          </option>)}
        </select>
      </label>
      {selected && <Panel id="schedules" title="Defense schedule" className="mb-6">
        <p>{selected.scheduling_status_label} · {selected.approval_status_label}</p>
        {selected.schedule && <p>{selected.schedule.date} · {selected.schedule.start_time}–{selected.schedule.end_time} · {selected.schedule.venue_or_link}</p>}
        {selected.signed_form_ready && <Documents inline key={selected.pdf_file} file={selected.pdf_file}
          path={`application/${selected.application_id}/${selected.attempt}`} />}
      </Panel>}
      </>}
    </>
  );
}
