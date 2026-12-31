'use client';
import Spinner from '../Spinner';

import { useMemo, useState } from 'react';
import { FiRefreshCw, FiTrash2, FiUsers, FiX } from 'react-icons/fi';
import { toast } from 'react-toastify';

import { Notice, StatusBadge } from '@/components/common/Feedback';
import {
  useRemovePanelistMutation,
  useReplaceApplicationAssignmentMutation,
  useReplaceNominationAssignmentMutation,
} from '@/redux/features/authApiSlice';
import { FacultySelector } from './FacultySelector';
import { workflowErrorText } from './errors';
import Panel from './Panel';

export interface ManagedAssignment {
  assignmentId?: number;
  role: string;
  label: string;
  facultyId: number;
  name: string;
  department?: string;
  response?: string;
  note?: string;
}

interface AssignmentManagerProps {
  children?: (actions: (assignmentId: number) => React.ReactNode) => React.ReactNode;
  assignments: ManagedAssignment[];
  mode: 'application' | 'nomination';
  applicationId?: number;
  nominationId?: number;
  /** Department Head / Dean (any row) or assigned Adviser (panelist rows). */
  canDirectReplace: boolean;
  /** Department Head / Dean only — required to change the Adviser row. */
  canReplaceAdviser: boolean;
  /** Research-group student: records a request instead of changing assignments. */
  canRequest: boolean;
  department?: string;
  onChanged?: () => void;
}

type DialogState =
  | { kind: 'replace'; assignment: ManagedAssignment }
  | { kind: 'remove'; assignment: ManagedAssignment }
  | null;

/**
 * Current-assignments table with audited Change/Replace/Remove actions.
 * Replacements go through the backend replace endpoints (reason required,
 * previous assignment superseded with history preserved, replacement must
 * accept independently). Students submit a request instead of a change.
 */
export default function AssignmentManager({
  children,
  assignments,
  mode,
  applicationId,
  nominationId,
  canDirectReplace,
  canReplaceAdviser,
  canRequest,
  department,
  onChanged,
}: AssignmentManagerProps) {
  const [replaceApplicationAssignment, { isLoading: replacingApp }] = useReplaceApplicationAssignmentMutation();
  const [replaceNominationAssignment, { isLoading: replacingNom }] = useReplaceNominationAssignmentMutation();
  const [removePanelist, { isLoading: removing }] = useRemovePanelistMutation();
  const [dialog, setDialog] = useState<DialogState>(null);
  const [facultyId, setFacultyId] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const busy = replacingApp || replacingNom || removing;
  const otherFacultyIds = useMemo(
    () => assignments
      .filter((assignment) => dialog && assignment.facultyId !== dialog.assignment.facultyId)
      .map((assignment) => assignment.facultyId),
    [assignments, dialog],
  );

  const canDirectFor = (assignment: ManagedAssignment) =>
    assignment.role === 'adviser' ? canReplaceAdviser : canDirectReplace;
  const canActOn = (assignment: ManagedAssignment) => canDirectFor(assignment) || canRequest;

  const openReplace = (assignment: ManagedAssignment) => {
    setDialog({ kind: 'replace', assignment });
    setFacultyId('');
    setReason('');
    setError(null);
  };
  const openRemove = (assignment: ManagedAssignment) => {
    setDialog({ kind: 'remove', assignment });
    setFacultyId('');
    setReason('');
    setError(null);
  };
  const close = () => {
    if (busy) return;
    setDialog(null);
  };

  const submit = async () => {
    if (!dialog) return;
    const assignment = dialog.assignment;
    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      setError('A reason for this change is required.');
      return;
    }
    setError(null);
    try {
      let requested = false;
      if (dialog.kind === 'remove') {
        if (mode !== 'application' || !applicationId || !assignment.assignmentId) return;
        await removePanelist({
          applicationID: applicationId,
          assignmentID: assignment.assignmentId,
          reason: trimmedReason,
        }).unwrap();
        toast.success(`${assignment.name} removed from the panel.`);
      } else {
        if (!facultyId) {
          setError('Select a replacement faculty member.');
          return;
        }
        if (mode === 'application') {
          if (!applicationId || !assignment.assignmentId) return;
          const result = await replaceApplicationAssignment({
            applicationID: applicationId,
            assignmentID: assignment.assignmentId,
            faculty_id: Number(facultyId),
            reason: trimmedReason,
          }).unwrap();
          requested = Boolean(result?.requested);
        } else {
          if (!nominationId) return;
          const result = await replaceNominationAssignment({
            nominationID: nominationId,
            role: assignment.role,
            faculty_id: Number(facultyId),
            reason: trimmedReason,
          }).unwrap();
          requested = Boolean(result?.requested);
        }
        toast.success(
          requested
            ? 'Reassignment request sent to your Department Head and Adviser.'
              : assignment.role === 'adviser' ? 'Adviser updated. Endorsement is required for the new submission.'
              : 'Assignment updated. The replacement must accept independently; previous decisions stay in the history.',
        );
      }
      setDialog(null);
      onChanged?.();
    } catch (err) {
      setError(workflowErrorText(err));
    }
  };

  if (!assignments.length) {
    return (
      <Panel title="Current assignments" description="No adviser or panel assignments are recorded yet.">
        <p className="text-sm text-mutedSlate">Assignments appear here once a nomination or defense application exists.</p>
      </Panel>
    );
  }

  const actions = (assignment: ManagedAssignment) => canActOn(assignment) ? (
    <div className="inline-flex flex-wrap justify-end gap-1.5">
      <button type="button" className="rk-btn-secondary rk-btn-sm" onClick={() => openReplace(assignment)}
        aria-label={`${canDirectFor(assignment) ? 'Replace' : 'Request replacement for'} ${assignment.name}`} disabled={busy}>
        <FiRefreshCw size={12} aria-hidden /> {children && !canDirectFor(assignment) ? 'Request change' : assignment.role === 'adviser' ? 'Change' : 'Replace'}
      </button>
      {mode === 'application' && assignment.role !== 'adviser' && canDirectFor(assignment) && (
        <button type="button" className="rk-btn-danger-outline rk-btn-sm" onClick={() => openRemove(assignment)}
          disabled={busy} aria-label={`Remove ${assignment.name}`}>
          <FiTrash2 size={12} aria-hidden /> Remove
        </button>
      )}
    </div>
  ) : <span className="text-xs text-mutedSlate">Locked</span>;

  return (
    <>
      {children ? children(id => {
        const assignment = assignments.find(item => item.assignmentId === id);
        return assignment && actions(assignment);
      }) : <Panel
        title="Current assignments"
        description="Each replacement needs a reason. New panelists must accept their invitation. A replacement adviser reviews the submission directly."
      >
        <div className="overflow-x-auto">
          <table className="rk-table min-w-[640px]">
            <thead>
              <tr>
                <th>Position</th>
                <th>Assigned person</th>
                <th>Department</th>
                <th>Response</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {assignments.map((assignment) => (
                <tr key={`${assignment.role}-${assignment.facultyId}`}>
                  <td className="font-semibold text-ink">{assignment.label}</td>
                  <td>
                    {assignment.name}
                    {assignment.note ? (
                      <span className="block text-xs font-semibold text-[#9c2b2b]">{assignment.note}</span>
                    ) : null}
                  </td>
                  <td className="text-mutedSlate">{assignment.department || '—'}</td>
                  <td>
                    {assignment.role === 'adviser' ? <StatusBadge status="active" label="Assigned" /> : assignment.response ? (
                      <StatusBadge status={assignment.response} />
                    ) : (
                      <span className="text-xs text-mutedSlate">—</span>
                    )}
                  </td>
                  <td className="text-right">{actions(assignment)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {canRequest && !canDirectReplace ? (
          <p className="mt-3 text-xs text-mutedSlate">
            Students cannot replace assignments directly. Use Replace to send a reasoned request to your Department Head and Adviser.
          </p>
        ) : null}
      </Panel>}

      {dialog ? (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="assignment-dialog-title"
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <FiUsers className="text-brandNavy" aria-hidden />
                <h3 id="assignment-dialog-title" className="text-lg font-bold text-brandNavy">
                  {dialog.kind === 'remove'
                    ? `Remove ${dialog.assignment.label}`
                    : canDirectFor(dialog.assignment)
                      ? `Replace ${dialog.assignment.label}`
                      : `Request ${dialog.assignment.label} replacement`}
                </h3>
              </div>
              <button
                type="button"
                className="rk-button-secondary !px-2.5"
                onClick={close}
                disabled={busy}
                aria-label="Close reassignment dialog"
              >
                <FiX size={16} aria-hidden />
              </button>
            </div>

            <p className="text-sm text-slate-600">
              Current: <span className="font-semibold text-ink">{dialog.assignment.name}</span>
              {dialog.assignment.department ? ` — ${dialog.assignment.department}` : ''}
            </p>

            {dialog.kind === 'replace' ? (
              <div className="mt-4">
                <label htmlFor="assignment-replacement" className="rk-label">
                  {canDirectFor(dialog.assignment) ? 'Replacement' : 'Requested replacement'} *
                </label>
                <FacultySelector
                  id="assignment-replacement"
                  value={facultyId}
                  onChange={setFacultyId}
                  department={department}
                  disabled={busy}
                  disabledIds={otherFacultyIds}
                  placeholder="Select replacement faculty member"
                />
                <p className="rk-hint">Grouped by department; search across all departments. Cross-department assignments are allowed.</p>
              </div>
            ) : null}

            <label className="mt-4 block">
              <span className="rk-label">Reason for {dialog.kind === 'remove' ? 'removal' : 'reassignment'} *</span>
              <textarea
                className="rk-textarea"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                rows={3}
                placeholder={dialog.kind === 'remove' ? 'Why is this panelist being removed?' : 'Why is this change needed (for example, the assigned person is unavailable)?'}
                disabled={busy}
              />
            </label>

            <p className="mt-3 rounded-xl bg-brandSurface px-4 py-3 text-xs leading-5 text-mutedSlate">
              {dialog.kind === 'remove'
                ? 'The removed assignment is deactivated and kept in the history. If the panel has already been endorsed, that endorsement must be renewed.'
                : canDirectFor(dialog.assignment)
                  ? dialog.assignment.role === 'adviser'
                    ? 'The new adviser must endorse the application. Previous decisions remain in the history.'
                    : 'The replacement must accept independently. Any previous endorsement must be renewed.'
                  : 'This sends a reasoned request to your Department Head and Adviser. Nothing changes until an authorized user confirms the replacement.'}
            </p>

            {error ? (
              <div className="mt-3">
                <Notice tone="error" title="Change not saved" message={error} />
              </div>
            ) : null}

            <div className="mt-6 flex justify-end gap-3 border-t border-slate-100 pt-5">
              <button type="button" className="rk-button-secondary" onClick={close} disabled={busy}>
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void submit()}
                disabled={busy || !reason.trim() || (dialog.kind === 'replace' && !facultyId)}
                className="inline-flex items-center gap-2 rounded-xl bg-brandNavy px-5 py-2 text-sm font-bold text-white disabled:opacity-60"
              >
                <FiRefreshCw size={15} aria-hidden />
                {busy
                  ? <><Spinner sm className="text-current" /> Saving…</>
                  : dialog.kind === 'remove'
                    ? 'Confirm removal'
                    : canDirectFor(dialog.assignment)
                      ? 'Confirm replacement'
                      : 'Send request'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
