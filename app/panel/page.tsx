'use client';

import { useEffect, useState, type ChangeEvent } from 'react';
import {
  FiAlertCircle,
  FiCheck,
  FiCheckCircle,
  FiClipboard,
  FiEdit3,
  FiFileText,
  FiX,
} from 'react-icons/fi';

import Link from 'next/link';

import PanelSidebar from '@/components/common/panel/Sidebar';
import Footer from '@/components/common/Footer';
import { AcademicReviewTools } from '@/components/common/academic/AcademicWorkflowTools';
import NotificationsList from '@/components/common/workflow/NotificationsList';
import { AdviserNominationReviews } from '@/components/common/workflow/NominationReviews';
import {
  PanelRegistrationCard,
  StudentRegistrationReviewQueue,
} from '@/components/common/workflow/Registrations';
import ScheduleCalendar from '@/components/common/workflow/ScheduleCalendar';
import ConfirmationModal from '@/components/common/workflow/ConfirmationModal';
import StatCard from '@/components/common/workflow/StatCard';
import Topbar from '@/components/common/workflow/Topbar';
import { BadgeCheck, CalendarClock, ClipboardCheck, Mail } from 'lucide-react';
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

function statusBadge(status?: string) {
  const s = (status || 'pending').toLowerCase();
  if (s === 'approved' || s === 'accepted' || s === 'confirmed') return 'bg-emerald-50 text-emerald-700 ring-emerald-200';
  if (s === 'rejected' || s === 'declined') return 'bg-red-50 text-red-700 ring-red-200';
  if (s === 'revision_required' || s === 'pending' || s === 'proposed') return 'bg-amber-50 text-amber-800 ring-amber-200';
  return 'bg-slate-100 text-slate-700 ring-slate-200';
}

function InvitationCard({
  invitation,
  busy,
  onRespond,
}: {
  invitation: PanelInvitation;
  busy: boolean;
  onRespond: (invitation: PanelInvitation, accept: boolean, reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  return (
    <li className="p-5 sm:p-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset ${statusBadge(invitation.response)}`}>invitation pending</span>
            <span className="text-xs font-medium text-slate-500">{invitation.position_label}</span>
            <span className="text-xs font-medium text-slate-500">{invitation.application.department}</span>
          </div>
          <h3 className="mt-2 text-sm font-bold text-slate-900 sm:text-base">{invitation.application.research_title || 'Untitled research'}</h3>
          <p className="mt-1 text-sm text-slate-600">Lead researcher: {invitation.application.lead_researcher || '—'}</p>
          <p className="mt-1 text-xs text-slate-500">
            {invitation.application.stage.replace('_', ' ')} · attempt {invitation.application.attempt} · {invitation.application.status}
          </p>
        </div>
        <div className="w-full shrink-0 xl:w-96">
          <label htmlFor={`invite-reason-${invitation.assignment_id}`} className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Reason (required to decline)
          </label>
          <textarea
            id={`invite-reason-${invitation.assignment_id}`}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={2}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#142F63] focus:ring-2 focus:ring-[#142F63]/15"
            placeholder="Explain why you cannot serve on this panel..."
          />
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => onRespond(invitation, true, '')} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60">
              <FiCheck size={14} /> Accept
            </button>
            <button type="button" disabled={busy || !reason.trim()} onClick={() => onRespond(invitation, false, reason)} className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60">
              <FiX size={14} /> Decline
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
  onDecide,
  onAttach,
}: {
  application: WorkflowApplication;
  facultyId?: number | null;
  busy: boolean;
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
    <li className="p-5 sm:p-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset ${statusBadge(application.status)}`}>
              {application.status.replace('_', ' ')}
            </span>
            <span className="text-xs font-medium text-slate-500">{application.stage_label}</span>
            <span className="text-xs font-medium text-slate-500">attempt {application.attempt}</span>
          </div>
          <h3 className="mt-2 text-sm font-bold text-slate-900 sm:text-base">{application.research_title || 'Untitled research'}</h3>
          <p className="mt-1 text-sm text-slate-600">Lead researcher: {application.lead_researcher || '—'}</p>
          {!!application.decision_reason && (
            <p className="mt-2 text-xs font-semibold text-rose-700">Decision reason: {application.decision_reason}</p>
          )}
          {myApproval && (
            <p className="mt-2 text-xs text-slate-600">
              Your decision: <span className="font-bold">{myApproval.status.replace('_', ' ')}</span>
              {myApproval.has_signature ? ' · signature attached' : ' · no signature attached'}
              {myApproval.reason ? ` · ${myApproval.reason}` : ''}
            </p>
          )}
          {!!application.approvals?.filter((a) => a.attempt === application.attempt && a.status !== 'pending').length && (
            <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50 p-3">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Panel review history (this attempt)</p>
              <ul className="mt-1.5 space-y-1 text-xs text-slate-600">
                {application.approvals
                  .filter((a) => a.attempt === application.attempt && a.status !== 'pending')
                  .map((a) => (
                    <li key={a.approval_id}>
                      <span className="font-semibold text-slate-800">{a.panelist}</span> — {a.status.replace('_', ' ')}
                      {a.decided_at ? ` · ${new Date(a.decided_at).toLocaleString()}` : ''}
                      {a.has_signature ? ' · signature attached' : ''}
                      {a.reason ? ` · ${a.reason}` : ''}
                      {a.comments ? ` · “${a.comments}”` : ''}
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </div>
        <div className="w-full shrink-0 space-y-3 xl:w-96">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="mb-2 flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] font-semibold leading-4 text-amber-900">
              <FiAlertCircle className="mt-0.5 shrink-0" size={12} />
              Before you approve: your e-signature will be attached to the official defense form for this application.
            </p>
            <label htmlFor={`signature-${application.application_id}`} className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Your signature {myApproval?.has_signature ? '(attached)' : '(required to approve)'}
            </label>
            <input id={`signature-${application.application_id}`} type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={chooseFile} disabled={busy || decided} className="w-full text-xs text-slate-600" />
            {preview && (
              <div className="mt-2 rounded-lg border border-slate-200 bg-white p-2">
                <p className="mb-1 text-[10px] font-semibold uppercase text-slate-500">Signature preview</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview} alt="Selected signature preview" className="h-16 max-w-full object-contain" />
              </div>
            )}
            {file && !decided && (
              <button type="button" disabled={busy} onClick={() => onAttach(application, file)} className="mt-2 rounded-lg border border-[#142F63] px-3 py-1.5 text-xs font-bold text-[#142F63] hover:bg-blue-50 disabled:opacity-50">
                Attach signature
              </button>
            )}
          </div>
          {!decided ? (
            <>
              <textarea
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                rows={2}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#142F63] focus:ring-2 focus:ring-[#142F63]/15"
                placeholder="Reason (required for reject / revision)"
              />
              <textarea
                value={comments}
                onChange={(event) => setComments(event.target.value)}
                rows={2}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#142F63] focus:ring-2 focus:ring-[#142F63]/15"
                placeholder="Optional comments"
              />
              {localError && <p className="text-xs font-semibold text-rose-700" role="alert">{localError}</p>}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (!file && !myApproval?.has_signature) {
                      setLocalError('Attach your e-signature first — approving attaches your signature to the defense form.');
                      return;
                    }
                    setLocalError(null);
                    setConfirmApproveOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  <FiCheck size={14} /> Approve with signature
                </button>
                <button type="button" disabled={busy || !reason.trim()} onClick={() => onDecide(application, 'revision', reason, comments, null)} className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-white hover:bg-amber-600 disabled:opacity-60">
                  <FiEdit3 size={14} /> Request revision
                </button>
                <button type="button" disabled={busy || !reason.trim()} onClick={() => onDecide(application, 'reject', reason, comments, null)} className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60">
                  <FiX size={14} /> Reject
                </button>
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-500">Your decision for this attempt is final. Prior decisions are preserved in the application history.</p>
          )}
        </div>
      </div>
      <ConfirmationModal
        open={confirmApproveOpen}
        title="Approve this defense?"
        message={(
          <>
            Your e-signature will be attached to the official defense form for{' '}
            <strong className="text-ink">{application.research_title || 'this application'}</strong>.
            This decision cannot be changed for this attempt.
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
    <div className="flex min-h-screen bg-[#F4F6FA]">
      <PanelSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <main className="flex-1 px-5 pb-16 pt-24 sm:px-8 md:pt-10">
          <div className="mx-auto w-full max-w-6xl">
            <Topbar notificationsHref="/panel#notifications" dashboardHref="/panel" />

            <div className="mb-8">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-600">RKIVE / Panel / Adviser Workspace</p>
              <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#142F63]">Adviser, Panelist &amp; Committee Review</h1>
              <p className="mt-2 max-w-3xl text-sm text-slate-500">
                Accept or decline panel invitations, attach your signature before approving a defense application, and review confirmed schedules.
              </p>
            </div>

            <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Panel workload at a glance">
              <StatCard label="Pending invitations" value={invitations.length} icon={Mail} tone="gold" detail="Accept or decline below" href="#invitations" />
              <StatCard label="Awaiting your review" value={decisionApps.length} icon={ClipboardCheck} tone="navy" detail="Adviser-endorsed applications" href="#reviews" />
              <StatCard label="Upcoming schedules" value={schedules.length} icon={CalendarClock} tone="navy" detail="Assigned defenses" href="/panel/schedule" />
              <StatCard
                label="Panel registration"
                value={panelRegistration ? panelRegistration.status.replace(/_/g, ' ') : 'Not submitted'}
                icon={BadgeCheck}
                tone={registrationApproved ? 'success' : 'warning'}
                detail={registrationApproved ? 'Eligible to participate' : 'Approval required to participate'}
                href="/panel/registration"
              />
            </section>

            {notice && (
              <div className={`mb-6 flex items-start gap-2 rounded-2xl border px-4 py-3 text-sm ${notice.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-700'}`}>
                {notice.type === 'ok' ? <FiCheckCircle className="mt-0.5 shrink-0" /> : <FiAlertCircle className="mt-0.5 shrink-0" />}
                {notice.text}
              </div>
            )}

            {!registrationApproved && (
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status">
                <span>
                  Panel registration {panelRegistration ? `is ${panelRegistration.status.replace('_', ' ')}` : 'has not been submitted yet'}.
                  Department Head approval is required before you can accept panel assignments or record defense approvals.
                </span>
                <Link href="/panel/registration" className="font-bold text-[#142F63] hover:underline">Open panel registration</Link>
              </div>
            )}

            <section id="registration" className="mb-6">
              <PanelRegistrationCard />
            </section>

            <section id="student-registrations" className="mb-6">
              <StudentRegistrationReviewQueue />
            </section>

            <section id="nomination-reviews" className="mb-6">
              <AdviserNominationReviews />
            </section>

            <section id="invitations" className="mb-6 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                <h2 className="flex items-center gap-2 text-base font-bold text-[#142F63]"><FiFileText /> Panel Invitations</h2>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{invitations.length}</span>
              </div>
              {invitations.length === 0 ? (
                <p className="px-6 py-8 text-center text-sm text-slate-500">No pending panel invitations.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {invitations.map((invitation) => (
                    <InvitationCard
                      key={invitation.assignment_id}
                      invitation={invitation}
                      busy={responding && busyId === `invite-${invitation.assignment_id}`}
                      onRespond={(item, accept, reason) => void onRespond(item, accept, reason)}
                    />
                  ))}
                </ul>
              )}
            </section>

            <section id="reviews" className="mb-6 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                <h2 className="flex items-center gap-2 text-base font-bold text-[#142F63]"><FiCheckCircle /> Applications Awaiting Your Decision</h2>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{decisionApps.length}</span>
              </div>
              {decisionApps.length === 0 ? (
                <p className="px-6 py-8 text-center text-sm text-slate-500">No Adviser-endorsed applications are currently awaiting your panel review.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {decisionApps.map((application) => (
                    <DecisionCard
                      key={application.application_id}
                      application={application}
                      facultyId={facultyId}
                      busy={Boolean(busyId?.startsWith(`signature-${application.application_id}`) || busyId?.startsWith(`decision-${application.application_id}`))}
                      onAttach={(app, file) => void onAttach(app, file)}
                      onDecide={(app, decision, reason, note, signature) => void onDecide(app, decision, reason, note, signature)}
                    />
                  ))}
                </ul>
              )}
            </section>

            <section id="schedule" className="mb-6">
              <ScheduleCalendar schedules={schedules} title="My Defense Schedule" emptyText="No defense schedules assigned to you yet." />
            </section>

            <section id="notifications" className="mb-6">
              <NotificationsList limit={6} />
            </section>

            <section id="academic-tools" className="mb-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="flex items-center gap-2 text-base font-bold text-[#142F63]"><FiClipboard /> Academic Review Tools</h2>
              <p className="mt-1 text-xs text-slate-500">
                Endorse defenses, score with the published CITC rubric, and verify revisions. Server-side rules limit each action to the assigned reviewer.
              </p>
              <div className="mt-5">
                <AcademicReviewTools applications={applications} facultyId={facultyId} />
              </div>
            </section>
          </div>
        </main>
        <Footer />
      </div>
    </div>
  );
}
