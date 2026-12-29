'use client';

import { useState } from 'react';
import { toast } from 'react-toastify';

import {
  useGetFacultyQuery,
  type WorkflowApplication,
  useAssignPanelistMutation,
  useUnlockPanelCorrectionMutation,
} from '@/redux/features/authApiSlice';
import { StatusBadge } from '@/components/common/Feedback';
import { FacultyDefenseReview } from '@/components/common/workflow/ApprovalActions';
import { FacultySelector } from '@/components/common/workflow/FacultySelector';
import AssignmentManager from '@/components/common/workflow/AssignmentManager';
import { workflowErrorText } from '@/components/common/workflow/errors';

export function HeadReview({ selected, close, refetchApps, detailError }: {
  selected: WorkflowApplication; close: () => void; refetchApps: () => void; detailError: boolean;
}) {
  const { data: faculty } = useGetFacultyQuery(undefined, { skip: !selected.permissions?.can_assign_panels });

  const [assignPanelist] = useAssignPanelistMutation();
  const [unlockPanel] = useUnlockPanelCorrectionMutation();

  const [facultyId, setFacultyId] = useState('');
  const [assignmentReason, setAssignmentReason] = useState('');
  const [position, setPosition] = useState('panel1');
  const [busy, setBusy] = useState(false);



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
    <FacultyDefenseReview application={selected} role="department_head" close={close} detailError={detailError}
          panel={<>
            {awaitingNomination && <p>Edit this roster from Panel nominations or Student monitoring.</p>}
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
    />
  );
}
