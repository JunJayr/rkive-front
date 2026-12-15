'use client';

import { useEffect, useState, type ChangeEvent } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  BadgeCheck,
  CalendarDays,
  Check,
  ClipboardCheck,
  Mail,
  PencilLine,
  X,
} from 'lucide-react';

import PanelSidebar from '@/components/common/panel/Sidebar';
import { AcademicReviewTools } from '@/components/common/academic/AcademicWorkflowTools';
import { Notice, StatusBadge } from '@/components/common/Feedback';
import NotificationsList from '@/components/common/workflow/NotificationsList';
import { AdviserNominationReviews } from '@/components/common/workflow/NominationReviews';
import {
  PanelRegistrationCard,
  REGISTERED_SIGNATURE_NOTICE,
  StudentRegistrationReviewQueue,
} from '@/components/common/workflow/Registrations';
import ApprovalProgress from '@/components/common/workflow/ApprovalProgress';
import ScheduleCalendar from '@/components/common/workflow/ScheduleCalendar';
import ConfirmationModal from '@/components/common/workflow/ConfirmationModal';
import StatCard from '@/components/common/workflow/StatCard';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Panel from '@/components/common/workflow/Panel';
import { workflowErrorText } from '@/components/common/workflow/errors';
import {
  useGetUserProfileQuery,
  useGetPanelRegistrationQuery,
  useGetPanelInvitationsQuery,
  useGetApplicationsQuery,
  useGetPanelSchedulesQuery,
  useRespondAssignmentMutation,
  useAttachSignatureMutation,
  useDecideApplicationMutation,
  type PanelInvitation,
  type WorkflowApplication,
} from '@/redux/features/authApiSlice';

function errorText(error: unknown): string {
  return workflowErrorText(error);
}

function InvitationCard({
  invitation,
  busy,
  canAccept,
  onRespond,
}: {
  invitation: PanelInvitation;
  busy: boolean;
  canAccept: boolean;
  onRespond: (invitation: PanelInvitation, accept: boolean, reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  return (
    <li className="px-5 py-5 sm:px-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status="pending" label="Invitation pending" />
            <span className="text-xs font-medium text-mutedSlate">{invitation.position_label}</span>
            <span className="text-xs font-medium text-mutedSlate">{invitation.application.department}</span>
          </div>
          <h3 className="mt-2 font-sans text-[15px] font-bold text-ink">{invitation.application.research_title || 'Untitled research'}</h3>
          <p className="mt-1 text-sm text-mutedSlate">Lead researcher: {invitation.application.lead_researcher || '—'}</p>
          <p className="mt-1 text-xs text-mutedSlate">
            {invitation.application.stage.replace('_', ' ')} · attempt {invitation.application.attempt} · {invitation.application.status.replace(/_/g, ' ')}
          </p>
        </div>
        <div className="w-full shrink-0 xl:w-96">
          <label htmlFor={`invite-reason-${invitation.assignment_id}`} className="rk-label">
            Reason <span className="font-normal text-mutedSlate">(required to decline)</span>
          </label>
          <textarea
            id={`invite-reason-${invitation.assignment_id}`}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={2}
            className="rk-textarea"
            placeholder="Explain why you cannot serve on this panel…"
          />
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || !canAccept}
              title={canAccept ? undefined : 'Department Head approval of your panel registration is required before you can accept.'}
              onClick={() => onRespond(invitation, true, '')}
              className="rk-btn-success rk-btn-sm disabled:opacity-60"
            >
              <Check size={14} aria-hidden /> Accept invitation
            </button>
            <button type="button" disabled={busy || !reason.trim()} onClick={() => onRespond(invitation, false, reason)} className="rk-btn-danger-outline rk-btn-sm disabled:opacity-60">
              <X size={14} aria-hidden /> Decline
            </button>
          </div>
        </div>
      </div>
    </li>
  );
}

function DecisionCard({
  application,
  facultyId,
  busy,
  canDecide,
  hasRegisteredSignature,
  onDecide,
  onAttach,
}: {
  application: WorkflowApplication;
  facultyId?: number | null;
  busy: boolean;
  canDecide: boolean;
  hasRegisteredSignature: boolean;
  onDecide: (application: WorkflowApplication, decision: 'approve' | 'reject' | 'revision', reason: string, comments: string, signature: File | null) => void;
  onAttach: (application: WorkflowApplication, file: File) => void;
}) {
  const [reason, setReason] = useState('');
  const [comments, setComments] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [confirmApproveOpen, setConfirmApproveOpen] = useState(false);

  const myPanelIds = new Set(
    (application.panel || [])
      .filter((member) => member.faculty_id === facultyId || Boolean((member as any).is_mine))
      .map((member) => member.faculty_id)
      .filter((id): id is number => typeof id === 'number')
  );
  const myApproval = application.approvals?.find((approval) =>
    myPanelIds.has(approval.faculty_id) && approval.attempt === application.attempt
  );
  const decided = Boolean(myApproval && ['approved', 'rejected', 'revision_required'].includes(myApproval.status));

  useEffect(() => {
    return () => { if (preview) URL.revokeObjectURL(preview); };
  }, [preview]);

  const chooseFile = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0] ?? null;
    setFile(selected);
    setPreview(selected ? URL.createObjectURL(selected) : null);
  };

  return (
    <li className="px-5 py-5 sm:px-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={application.status} />
            <span className="text-xs font-medium text-mutedSlate">{application.stage_label}</span>
            <span className="text-xs font-medium text-mutedSlate">attempt {application.attempt}</span>
          </div>
          <h3 className="mt-2 font-sans text-[15px] font-bold text-ink">{application.research_title || 'Untitled research'}</h3>
          <p className="mt-1 text-sm text-mutedSlate">Lead researcher: {application.lead_researcher || '—'}</p>
          {!!application.decision_reason && (
            <p className="mt-2 text-xs font-semibold text-[#9c2b2b]">Decision reason: {application.decision_reason}</p>
          )}
          {myApproval && (
            <p className="mt-2 text-xs text-mutedSlate">
              Your decision: <span className="font-bold text-ink">{myApproval.status.replace('_', ' ')}</span>
              {myApproval.has_signature ? ' · signature attached' : ' · no signature attached'}
              {myApproval.reason ? ` · ${myApproval.reason}` : ''}
            </p>
          )}
          {!!application.approvals?.filter((a) => a.attempt === application.attempt && a.status !== 'pending').length && (
            <div className="mt-3 rounded-lg border border-brandBorder bg-brandSurface/60 px-3.5 py-3">
              <p className="text-[11px] font-bold uppercase tracking-wide text-mutedSlate">Panel review history (this attempt)</p>
              <ul className="mt-1.5 space-y-1 text-xs text-mutedSlate">
                {application.approvals
                  .filter((a) => a.attempt === application.attempt && a.status !== 'pending')
                  .map((a) => (
                    <li key={a.approval_id}>
                      <span className="font-semibold text-ink">{a.panelist}</span> — {a.status.replace('_', ' ')}
                      {a.decided_at ? ` · ${new Date(a.decided_at).toLocaleString()}` : ''}
                      {a.has_signature ? ' · signature attached' : ''}
                      {a.reason ? ` · ${a.reason}` : ''}
                      {a.comments ? ` · “${a.comments}”` : ''}
                    </li>
                  ))}
              </ul>
            </div>
          )}
          <details className="group mt-3 rounded-lg border border-brandBorder bg-white px-3.5 py-3">
            <summary className="cursor-pointer text-xs font-bold text-brandNavy marker:text-brandGold">
              Full approval timeline — Adviser → Panel → Department Head → Dean
            </summary>
            <div className="mt-3">
              <ApprovalProgress application={application} />
            </div>
          </details>
        </div>
        <div className="w-full shrink-0 space-y-3 xl:w-96">
          <div className="rounded-xl border border-brandBorder bg-brandSurface/60 p-3.5">
            <p className="mb-2.5 flex items-start gap-1.5 rounded-lg border border-warning/40 bg-warning/10 px-2.5 py-2 text-[11px] font-semibold leading-4 text-[#7c4a08]">
              <AlertTriangle className="mt-0.5 shrink-0" size={12} aria-hidden />
              <span>{REGISTERED_SIGNATURE_NOTICE}</span>
            </p>
            <label htmlFor={`signature-${application.application_id}`} className="rk-label">
              Your signature{' '}
              <span className="font-normal text-mutedSlate">
                {myApproval?.has_signature
                  ? '(attached)'
                  : hasRegisteredSignature
                    ? '(registered signature on file — will be affixed on approval; upload only to attach a different authorized signature)'
                    : '(required to approve)'}
              </span>
            </label>
            <input id={`signature-${application.application_id}`} type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={chooseFile} disabled={busy || decided} className="rk-file-input" />
            {preview && (
              <div className="mt-2 rounded-lg border border-brandBorder bg-white p-2">
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-mutedSlate">Signature preview</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview} alt="Selected signature preview" className="h-16 max-w-full object-contain" />
              </div>
            )}
            {file && !decided && (
              <button type="button" disabled={busy} onClick={() => onAttach(application, file)} className="rk-btn-secondary rk-btn-sm mt-2.5 disabled:opacity-50">
                Attach signature
              </button>
            )}
          </div>
          {!decided ? (
            <>
              <div>
                <label htmlFor={`decision-reason-${application.application_id}`} className="rk-label">
                  Reason <span className="font-normal text-mutedSlate">(required for reject / revision)</span>
                </label>
                <textarea
                  id={`decision-reason-${application.application_id}`}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  rows={2}
                  className="rk-textarea"
                  placeholder="Reason for rejection or revision request…"
                />
              </div>
              <div>
                <label htmlFor={`decision-comments-${application.application_id}`} className="rk-label">
                  Comments <span className="font-normal text-mutedSlate">(optional)</span>
                </label>
                <textarea
                  id={`decision-comments-${application.application_id}`}
                  value={comments}
                  onChange={(event) => setComments(event.target.value)}
                  rows={2}
                  className="rk-textarea"
                  placeholder="Additional remarks for the research group…"
                />
              </div>
              {localError && <p className="text-xs font-semibold text-danger" role="alert">{localError}</p>}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy || !canDecide}
                  title={canDecide ? undefined : 'Department Head approval of your panel registration is required before you can review defenses.'}
                  onClick={() => {
                    if (!file && !myApproval?.has_signature && !hasRegisteredSignature) {
                      setLocalError('No registered e-signature is on file. Complete panel registration with your e-signature, or attach a signature image first.');
                      return;
                    }
                    setLocalError(null);
                    setConfirmApproveOpen(true);
                  }}
                  className="rk-btn-success rk-btn-sm disabled:opacity-60"
                >
                  <Check size={14} aria-hidden /> Approve with signature
                </button>
                <button type="button" disabled={busy || !canDecide || !reason.trim()} onClick={() => onDecide(application, 'revision', reason, comments, null)} className="rk-btn-amber rk-btn-sm disabled:opacity-60">
                  <PencilLine size={14} aria-hidden /> Request revision
                </button>
                <button type="button" disabled={busy || !canDecide || !reason.trim()} onClick={() => onDecide(application, 'reject', reason, comments, null)} className="rk-btn-danger rk-btn-sm disabled:opacity-60">
                  <X size={14} aria-hidden /> Reject
                </button>
              </div>
            </>
          ) : (
            <p className="text-xs leading-5 text-mutedSlate">Your decision for this attempt is final. Prior decisions are preserved in the application history.</p>
          )}
        </div>
      </div>
      <ConfirmationModal
        open={confirmApproveOpen}
        title="Approve this defense?"
        message={(
          <>
            <p>
              Your e-signature will be attached to the official defense form for{' '}
              <strong className="text-ink">{application.research_title || 'this application'}</strong>.
              This decision cannot be changed for this attempt.
            </p>
            <p className="mt-2">{REGISTERED_SIGNATURE_NOTICE}</p>
          </>
        )}
        confirmLabel="Yes, approve with my signature"
        busy={busy}
        onCancel={() => setConfirmApproveOpen(false)}
        onConfirm={() => {
          setConfirmApproveOpen(false);
          onDecide(application, 'approve', '', comments, file);
        }}
      />
    </li>
  );
}

export default function PanelDashboardPage() {
  const { data: profile } = useGetUserProfileQuery();
  const facultyId = profile?.faculty_id ?? null;
  const { data: panelRegistration } = useGetPanelRegistrationQuery();
  const { data: invitations = [], refetch: refetchInvitations } = useGetPanelInvitationsQuery();
  const { data: applications = [], refetch: refetchApplications } = useGetApplicationsQuery({ scope: 'mine' });
  const { data: schedules = [] } = useGetPanelSchedulesQuery();

  const [respondAssignment, { isLoading: responding }] = useRespondAssignmentMutation();
  const [attachSignature] = useAttachSignatureMutation();
  const [decideApplication] = useDecideApplicationMutation();

  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Backend record_panel_decision only accepts decisions in 'panel_review'
  // (after Adviser endorsement). Adviser endorsement itself is handled in the
  // Academic Review Tools below for applications still in 'submitted'.
  const decisionApps = applications.filter((app) =>
    app.status === 'panel_review'
    && app.panel.some((member) => (member.faculty_id === facultyId || Boolean((member as any).is_mine)) && member.response === 'accepted' && member.position !== 'adviser')
  );
  const registrationApproved = panelRegistration?.status === 'approved';

  const refreshWorkflow = async () => {
    await Promise.all([refetchInvitations(), refetchApplications()]);
  };

  const onRespond = async (invitation: PanelInvitation, accept: boolean, reason: string) => {
    setBusyId(`invite-${invitation.assignment_id}`);
    setNotice(null);
    try {
      await respondAssignment({ assignmentID: invitation.assignment_id, decision: accept ? 'accept' : 'decline', reason }).unwrap();
      setNotice({ type: 'ok', text: `Invitation ${accept ? 'accepted' : 'declined'}.` });
      await refreshWorkflow();
    } catch (error) {
      setNotice({ type: 'err', text: errorText(error) });
    } finally {
      setBusyId(null);
    }
  };

  const onAttach = async (application: WorkflowApplication, signature: File) => {
    setBusyId(`signature-${application.application_id}`);
    setNotice(null);
    try {
      await attachSignature({ applicationID: application.application_id, signature }).unwrap();
      setNotice({ type: 'ok', text: 'Signature attached to your approval record.' });
      await refreshWorkflow();
    } catch (error) {
      setNotice({ type: 'err', text: errorText(error) });
    } finally {
      setBusyId(null);
    }
  };

  const onDecide = async (application: WorkflowApplication, decision: 'approve' | 'reject' | 'revision', reason: string, note: string, signature: File | null) => {
    setBusyId(`decision-${application.application_id}`);
    setNotice(null);
    try {
      await decideApplication({ applicationID: application.application_id, decision, reason, comments: note, signature: signature ?? undefined }).unwrap();
      setNotice({ type: 'ok', text: `Decision recorded: ${decision}.` });
      await refreshWorkflow();
    } catch (error) {
      setNotice({ type: 'err', text: errorText(error) });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <DashboardShell sidebar={<PanelSidebar />} notificationsHref="/panel#notifications" dashboardHref="/panel" maxWidth="max-w-6xl">
      <DashboardHeader
        eyebrow="Panel / Adviser workspace"
        title="Adviser, Panelist & Committee Review"
        subtitle="Accept or decline panel invitations, attach your signature before approving a defense application, and review confirmed schedules."
      />

      <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Panel workload at a glance">
        <StatCard label="Pending invitations" value={invitations.length} icon={Mail} tone="gold" detail="Accept or decline below" href="#invitations" />
        <StatCard label="Awaiting your review" value={decisionApps.length} icon={ClipboardCheck} tone="navy" detail="Adviser-endorsed applications" href="#reviews" />
        <StatCard label="Upcoming schedules" value={schedules.length} icon={CalendarDays} tone="navy" detail="Assigned defenses" href="/panel/schedule" />
        <StatCard
          label="Panel registration"
          value={panelRegistration ? <span className="capitalize">{panelRegistration.status.replace(/_/g, ' ')}</span> : 'Not submitted'}
          icon={BadgeCheck}
          tone={registrationApproved ? 'success' : 'warning'}
          detail={registrationApproved ? 'Eligible to participate' : 'Approval required to participate'}
          href="/panel/registration"
        />
      </section>

      {notice && (
        <div className="mb-6">
          <Notice
            tone={notice.type === 'ok' ? 'success' : 'error'}
            title={notice.type === 'ok' ? 'Done' : 'Action needed'}
            message={notice.text}
          />
        </div>
      )}

      {!registrationApproved && (
        <div className="mb-6">
          <Notice
            tone="warning"
            title="Panel registration incomplete"
            message={
              <>
                Panel registration {panelRegistration ? `is ${panelRegistration.status.replace('_', ' ')}` : 'has not been submitted yet'}.
                Department Head approval is required before you can accept panel assignments or record defense approvals.{' '}
                <Link href="/panel/registration" className="font-bold text-brandNavy underline underline-offset-2">
                  Open panel registration
                </Link>
              </>
            }
          />
        </div>
      )}

      <Panel
        id="invitations"
        title={
          <span className="flex items-center gap-2">
            <Mail size={16} className="text-brandNavy" aria-hidden /> Panel invitations
          </span>
        }
        actions={<span className="rounded-md bg-brandSurface px-2 py-0.5 text-xs font-semibold text-mutedSlate ring-1 ring-brandBorder">{invitations.length} pending</span>}
        padded={false}
        className="mb-6"
      >
        {invitations.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-mutedSlate sm:px-6">
            No pending panel invitations. New invitations from Department Heads will appear here.
          </p>
        ) : (
          <ul className="divide-y divide-brandBorder/70">
            {invitations.map((invitation) => (
              <InvitationCard
                key={invitation.assignment_id}
                invitation={invitation}
                busy={responding && busyId === `invite-${invitation.assignment_id}`}
                canAccept={registrationApproved}
                onRespond={(item, accept, reason) => void onRespond(item, accept, reason)}
              />
            ))}
          </ul>
        )}
      </Panel>

      <Panel
        id="reviews"
        title={
          <span className="flex items-center gap-2">
            <ClipboardCheck size={16} className="text-brandNavy" aria-hidden /> Applications awaiting your decision
          </span>
        }
        actions={<span className="rounded-md bg-brandSurface px-2 py-0.5 text-xs font-semibold text-mutedSlate ring-1 ring-brandBorder">{decisionApps.length} waiting</span>}
        padded={false}
        className="mb-6"
      >
        {decisionApps.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-mutedSlate sm:px-6">
            No Adviser-endorsed applications are currently awaiting your panel review.
          </p>
        ) : (
          <ul className="divide-y divide-brandBorder/70">
            {decisionApps.map((application) => (
              <DecisionCard
                key={application.application_id}
                application={application}
                facultyId={facultyId}
                busy={Boolean(busyId?.startsWith(`signature-${application.application_id}`) || busyId?.startsWith(`decision-${application.application_id}`))}
                canDecide={registrationApproved}
                hasRegisteredSignature={Boolean(panelRegistration?.has_signature)}
                onAttach={(app, file) => void onAttach(app, file)}
                onDecide={(app, decision, reason, note, signature) => void onDecide(app, decision, reason, note, signature)}
              />
            ))}
          </ul>
        )}
      </Panel>

      <section id="registration" className="mb-6">
        <PanelRegistrationCard />
      </section>

      <section id="student-registrations" className="mb-6">
        <StudentRegistrationReviewQueue />
      </section>

      <section id="nomination-reviews" className="mb-6">
        <AdviserNominationReviews />
      </section>

      <section id="schedule" className="mb-6">
        <ScheduleCalendar schedules={schedules} title="My defense schedule" emptyText="No defense schedules assigned to you yet." />
      </section>

      <Panel
        id="academic-tools"
        title="Academic review tools"
        description="Endorse defenses, score with the published CITC rubric, and verify revisions. Server-side rules limit each action to the assigned reviewer."
        className="mb-6"
      >
        <AcademicReviewTools applications={applications} facultyId={facultyId} />
      </Panel>

      <section id="notifications">
        <NotificationsList limit={6} />
      </section>
    </DashboardShell>
  );
}
