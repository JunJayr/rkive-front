'use client';

import { useState } from 'react';
import { Metrics } from '../Metrics';
import { toast } from 'react-toastify';
import StudentMonitor from '../StudentMonitor';

import {
  useGetFacultyQuery,
  useGetApplicationsQuery, useGetApplicationQuery,
  useAssignPanelistMutation,
  useUnlockPanelCorrectionMutation,
} from '@/redux/features/authApiSlice';
import { StatusBadge } from '@/components/common/Feedback';
import { FacultyDefenseReview } from '@/components/common/workflow/ApprovalActions';
import { DepartmentHeadNominationReviews } from '@/components/common/workflow/NominationReviews';
import {
  PanelRegistrationReviewQueue,
  PendingPanelRegistrationQueue,
} from '@/components/common/workflow/Registrations';
import { FacultySelector } from '@/components/common/workflow/FacultySelector';
import ManagePanelRoster from '@/components/common/workflow/ManagePanelRoster';
import AssignmentManager from '@/components/common/workflow/AssignmentManager';
import { workflowErrorText } from '@/components/common/workflow/errors';

export function DepartmentHeadContent({ page, initialId = null, readyOnly }: { page: string; initialId?: number | null; readyOnly: boolean }) {
  const [selectedId, setSelectedId] = useState(initialId);
  const { data: faculty } = useGetFacultyQuery(undefined, { skip: page !== 'applications' || !selectedId });
  const { data: applications, refetch: refetchApps, isLoading, isError } = useGetApplicationsQuery(
    { scope: 'department' }, { skip: page !== 'applications', pollingInterval: 30000, refetchOnMountOrArgChange: true },
  );

  const [assignPanelist] = useAssignPanelistMutation();
  const [unlockPanel] = useUnlockPanelCorrectionMutation();

  const [appQuery, setAppQuery] = useState('');
  const [facultyId, setFacultyId] = useState('');
  const [assignmentReason, setAssignmentReason] = useState('');
  const [position, setPosition] = useState('panel1');
  const [busy, setBusy] = useState(false);


  const [stage, setStage] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('Newest');
  const list = (applications ?? []).filter(a => !readyOnly || a.permissions?.can_recommend);
  const filtered = list.filter(a => (!stage || a.stage === stage) && (!status || a.status === status)
    && [a.research_title, a.lead_researcher, a.adviser_name, a.stage_label, a.status].join(' ').toLowerCase().includes(appQuery.trim().toLowerCase()))
    .sort((a,b) => sort === 'Title' ? a.research_title.localeCompare(b.research_title)
      : (sort === 'Newest' ? 1 : -1) * (b.submitted_at || b.created_at || '').localeCompare(a.submitted_at || a.created_at || ''));
  const active = list.find(a => a.application_id === selectedId);
  const { currentData: detail } = useGetApplicationQuery(active?.application_id ?? 0, {
    skip: !active || page !== 'applications', pollingInterval: 30000, refetchOnMountOrArgChange: true,
  });
  const selected = active && (detail ?? active);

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
      {page === 'student-registrations' && <StudentMonitor />}
      {page === 'applications' && isLoading && <p role="status">Loading applications…</p>}
      {isError && <button className="rk-link mb-4" onClick={() => refetchApps()}>Could not load applications. Retry</button>}
      {page === 'panel-registrations' && <PanelRegistrationReviewQueue />}
      {page === 'pending-panel-registrations' && <PendingPanelRegistrationQueue />}
      {page === 'nominations' && <><ManagePanelRoster /><DepartmentHeadNominationReviews /></>}

      {page === 'applications' && !isLoading && !isError && <div className="space-y-4">
        <Metrics items={[
          ['For review', filtered.filter(a => a.permissions?.can_recommend).length],
          ['In progress', filtered.filter(a => !a.permissions?.can_recommend && !['approved','rejected','revision_required'].includes(a.status)).length],
          ['Approved', filtered.filter(a => a.status === 'approved').length],
        ]} />
        <section className="rk-card overflow-hidden">
          <div className="flex flex-wrap gap-3 p-4">
            <input type="search" className="rk-input min-w-44 flex-1" value={appQuery} onChange={e => setAppQuery(e.target.value)}
              aria-label="Search defense applications" placeholder="Search title, researcher or adviser" />
            <select className="rk-input !w-auto" aria-label="Stage" value={stage} onChange={e => setStage(e.target.value)}>
              <option value="">All stages</option><option value="concept">Concept</option><option value="proposal">Proposal</option><option value="final">Final</option>
            </select>
            <select className="rk-input !w-auto" aria-label="Status" value={status} onChange={e => setStatus(e.target.value)}>
              <option value="">All statuses</option>{Array.from(new Set(list.map(a=>a.status))).sort().map(value =>
                <option key={value} value={value}>{value.replaceAll('_',' ')}</option>)}
            </select>
            <select className="rk-input !w-auto" aria-label="Sort" value={sort} onChange={e => setSort(e.target.value)}>
              <option>Newest</option><option>Oldest</option><option>Title</option>
            </select>
          </div>
          <div className="hidden grid-cols-[2fr_1fr_1fr_5rem] gap-4 bg-brandSurface px-5 py-3 text-xs font-bold text-mutedSlate lg:grid">
            <span>Research title</span><span>Stage</span><span>Status</span><span>Action</span>
          </div>
          {filtered.map(a => <button key={a.application_id} onClick={() => setSelectedId(a.application_id)}
            className="grid w-full grid-cols-2 items-center gap-3 border-t border-brandBorder px-5 py-4 text-left text-sm hover:bg-blue-50 lg:grid-cols-[2fr_1fr_1fr_5rem] lg:gap-4">
            <span className="col-span-2 min-w-0 font-semibold text-brandNavy [overflow-wrap:anywhere] lg:col-span-1">{a.research_title || 'Untitled defense'}
              <span className="mt-1 block text-xs font-normal text-mutedSlate">{a.lead_researcher}</span></span>
            <span>{a.stage_label}</span><span><StatusBadge status={a.status} /></span>
            <span className="font-semibold text-brandNavy">{a.permissions?.can_recommend ? 'Review' : 'View'} →</span>
          </button>)}
          {!filtered.length && <p className="p-6 text-center text-sm text-mutedSlate">No matching applications.</p>}
        </section>
        {selected && <FacultyDefenseReview key={`${selected.application_id}:${selected.attempt}`} application={selected} role="department_head"
          close={() => { setSelectedId(null); setFacultyId(''); setAssignmentReason(''); setPosition('panel1'); }}
          panel={<>
            {awaitingNomination && <p>Manage this roster under Panel nominations.</p>}
            {!!selected.panel_confirmations?.declined?.length && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              Replace declined invitations before approval. Panel changes may require renewed endorsement and reviews.
            </p>}
            {!awaitingNomination && selected.panel_locked && ['draft','revision_required','rejected'].includes(selected.status) &&
              <button onClick={unlock} disabled={busy} className="rk-btn-secondary">Unlock for correction</button>}
            {selected.permissions?.can_assign_panels && <details className="rounded-xl border border-brandBorder bg-white p-4">
              <summary className="mb-3 cursor-pointer text-sm font-semibold text-brandNavy">Add panel member</summary>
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

              </div>
            </details>}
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
              canDirectReplace={!awaitingNomination && selected.status !== 'approved'}
              canReplaceAdviser={!selected.nomination_id && !awaitingNomination && selected.status !== 'approved'}
              canRequest={false}
              onChanged={() => refetchApps()}
            />

          </>}
          history={<>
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
          </>}
        />}
      </div>}
    </>
  );
}
