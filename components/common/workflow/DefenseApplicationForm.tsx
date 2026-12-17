'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { toast } from 'react-toastify';
import {
  FiArrowLeft,
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiDownload,
  FiFileText,
  FiPlus,
  FiRefreshCw,
  FiTrash2,
  FiUsers,
  FiX,
} from 'react-icons/fi';

import {
  useGetWorkflowStatusQuery,
  useGetApplicationsQuery,
  useGetApplicationQuery,
  useCreateApplicationMutation,
  useUpdateApplicationMutation,
  useSubmitApplicationMutation,
  useReviseApplicationMutation,
  useApplicationGenerateMutation,
  useProposalGenerateMutation,
  useFinalGenerateMutation,
  useGetUserProfileQuery,
  useLazyGetSignedFormQuery,
  type Proponent,
} from '@/redux/features/authApiSlice';
import { useRegisteredStudentInfo } from '@/hooks/use-student-autofill';

import { ApplicationRevisionItemsCard } from '@/components/common/academic/AcademicWorkflowTools';
import AssignmentManager from '@/components/common/workflow/AssignmentManager';
import { departmentsMatch } from '@/components/common/workflow/facultyGroups';
import ApprovalProgress from '@/components/common/workflow/ApprovalProgress';
import { Notice, StatusBadge } from '@/components/common/Feedback';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import { useDepartmentOptions } from '@/hooks';
import Spinner from '@/components/common/Spinner';
import Sidebar from '@/components/common/Sidebar';
import Layout from '@/components/utils/Layout';

export type DefenseStage = 'concept' | 'proposal' | 'final';

const STAGE_TITLES: Record<DefenseStage, string> = {
  concept: 'Application for Concept Defense',
  proposal: 'Application for Proposal Defense',
  final: 'Application for Final Defense',
};

const inputClass = 'rk-input';
const labelClass = 'rk-label';

interface FormState {
  department: string;
  research_title: string;
  lead_researcher: string;
  lead_contactno: string;
  datetime_defense: string;
  place_defense: string;
  documenter: string;
}

interface ProponentRow {
  id: number;
  name: string;
  email: string;
}

const emptyForm: FormState = {
  department: '',
  research_title: '',
  lead_researcher: '',
  lead_contactno: '',
  datetime_defense: '',
  place_defense: '',
  documenter: '',
};

function localInputValue(value?: string | null): string {
  if (!value) return '';
  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}T${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`;
  }
  const match = value.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/);
  return match ? `${match[1]}T${match[2]}` : '';
}

function documentDateValue(value: string): string {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    hour12: true,
  });
}

function errorText(error: unknown): string {
  const data = (error as { data?: Record<string, unknown> })?.data;
  if (!data) return 'Unable to complete the request.';
  if (typeof data.error === 'string') return data.error;
  if (Array.isArray(data.reasons)) return (data.reasons as string[]).join(' ');
  return 'Unable to complete the request.';
}

export default function DefenseApplicationForm({ stage }: { stage: DefenseStage }) {
  const { data: profile } = useGetUserProfileQuery();
  const { leadResearcher: registeredLead, department: registeredDepartment, proponents: registeredProponents } = useRegisteredStudentInfo();
  const { data: workflowStatus, isLoading: statusLoading } = useGetWorkflowStatusQuery();
  const { data: applications, isLoading: appsLoading, refetch: refetchApplications } = useGetApplicationsQuery({ stage });

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const stageState = workflowStatus?.stages.find((item) => item.key === stage);
  const discoveredId = stageState?.application_id ?? applications?.[0]?.application_id ?? null;
  const applicationId = selectedId ?? discoveredId;

  const { data: application, refetch: refetchApplication } = useGetApplicationQuery(applicationId ?? 0, {
    skip: !applicationId,
  });

  // Reassignment authority (backend re-validates): Dean and the
  // application's Department Head may replace anyone including the
  // Adviser; the assigned Adviser may replace panelists only; other
  // group members may only request a change.
  const isDeanUser = profile?.account_type === 'dean' || Boolean(profile?.is_dean);
  const isDepartmentHeadForApp = Boolean(
    application
    && (profile?.account_type === 'department_head' || profile?.is_department_head || profile?.is_headdept)
    && departmentsMatch(application.department, profile?.department),
  );
  const assignedAdviserAssignment = application?.panel?.find((member) => member.position === 'adviser');
  const isAssignedAdviserForApp = Boolean(
    profile?.faculty_id && assignedAdviserAssignment
    && assignedAdviserAssignment.faculty_id === profile.faculty_id,
  );
  const canDirectReplace = isDeanUser || isDepartmentHeadForApp || isAssignedAdviserForApp;
  const canReplaceAdviser = isDeanUser || isDepartmentHeadForApp;

  const [createApplication, { isLoading: creating }] = useCreateApplicationMutation();
  const [updateApplication, { isLoading: updating }] = useUpdateApplicationMutation();
  const [submitApplication, { isLoading: submitting }] = useSubmitApplicationMutation();
  const [reviseApplication, { isLoading: revising }] = useReviseApplicationMutation();
  const [generateConcept, { isLoading: generatingConcept }] = useApplicationGenerateMutation();
  const [generateProposal, { isLoading: generatingProposal }] = useProposalGenerateMutation();
  const [generateFinal, { isLoading: generatingFinal }] = useFinalGenerateMutation();
  const [getSignedForm] = useLazyGetSignedFormQuery();

  const [form, setForm] = useState<FormState>(emptyForm);
  const departmentOptions = useDepartmentOptions(form.department);
  const [proponents, setProponents] = useState<ProponentRow[]>(() => [
    { id: 1, name: '', email: '' },
    { id: 2, name: '', email: '' },
    { id: 3, name: '', email: '' },
  ]);
  const nextProponentId = useRef(4);
  const loadedRef = useRef('');
  const seededRegistrationRef = useRef(false);
  const seededProponentsRef = useRef(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const generating = generatingConcept || generatingProposal || generatingFinal;
  const busy = creating || updating || submitting || revising || generating;

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    if (!application) return;
    const marker = `${application.application_id}:${application.attempt}`;
    if (loadedRef.current === marker) return;
    loadedRef.current = marker;
    setForm({
      department: application.department || '',
      research_title: application.research_title || '',
      lead_researcher: application.lead_researcher || '',
      lead_contactno: application.lead_contactno || '',
      datetime_defense: localInputValue(application.datetime_defense),
      place_defense: application.place_defense || '',
      documenter: application.documenter || '',
    });
    const saved = (application.proponents || []).map((item: Proponent) => {
      const raw: unknown = item;
      if (typeof raw === 'string') {
        return { id: nextProponentId.current++, name: raw, email: '' };
      }
      const record = raw as { name?: string; email?: string };
      return { id: nextProponentId.current++, name: record.name || '', email: record.email || '' };
    });
    setProponents(saved.length >= 3 ? saved : [
      ...saved,
      ...Array.from({ length: 3 - saved.length }, () => ({ id: nextProponentId.current++, name: '', email: '' })),
    ]);
  }, [application]);

  // Prefill from the student's approved academic registration for NEW
  // applications only. Never overwrite values loaded from an existing
  // application, and never write these edits back to registration records.
  useEffect(() => {
    if (application || applicationId || seededRegistrationRef.current) return;
    if (!registeredLead && !registeredDepartment) return;
    seededRegistrationRef.current = true;
    setForm((prev) => ({
      ...prev,
      department: prev.department || registeredDepartment || '',
      lead_researcher: prev.lead_researcher || registeredLead || '',
    }));
  }, [application, applicationId, registeredLead, registeredDepartment]);

  useEffect(() => {
    if (application || applicationId || seededProponentsRef.current) return;
    if (registeredProponents.length === 0) return;
    setProponents((prev) => {
      const hasUserInput = prev.some((row) => row.name.trim() || row.email.trim());
      if (hasUserInput) {
        seededProponentsRef.current = true;
        return prev;
      }
      seededProponentsRef.current = true;
      const seeded = registeredProponents.map((item, index) => ({
        id: index + 1,
        name: item.name || '',
        email: item.email || '',
      }));
      nextProponentId.current = Math.max(seeded.length + 1, 4);
      return seeded.length >= 3
        ? seeded
        : [
            ...seeded,
            ...Array.from({ length: 3 - seeded.length }, () => ({ id: nextProponentId.current++, name: '', email: '' })),
          ];
    });
  }, [application, applicationId, registeredProponents]);

  const refresh = async () => {
    await Promise.all([refetchApplications(), applicationId ? refetchApplication() : Promise.resolve()]);
  };

  const changeField = (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const changeProponent = (id: number, field: 'name' | 'email', value: string) => {
    setProponents((prev) => prev.map((row) => (row.id === id ? { ...row, [field]: value } : row)));
  };

  const addProponent = () => {
    setProponents((prev) => [...prev, { id: nextProponentId.current++, name: '', email: '' }]);
  };

  const removeProponent = (id: number) => {
    setProponents((prev) => (prev.length <= 3 ? prev : prev.filter((row) => row.id !== id)));
  };

  const applicantProponents: Proponent[] = proponents
    .filter((row) => row.name.trim())
    .map((row) => ({ name: row.name.trim(), email: row.email.trim() }));

  // Faculty selection belongs to the approved Panel Nomination. The server also
  // ignores client faculty IDs whenever a nomination/roster exists, but sending
  // none here keeps the defense form genuinely read-only.
  const applicationPayload = {
    department: form.department,
    research_title: form.research_title,
    lead_researcher: form.lead_researcher,
    lead_contactno: form.lead_contactno,
    datetime_defense: form.datetime_defense,
    place_defense: form.place_defense,
    documenter: form.documenter,
    proponents: applicantProponents,
  };

  const ensureDraft = async (): Promise<number> => {
    if (applicationId) {
      if (application?.permissions?.can_edit === false) {
        throw new Error('This application can no longer be edited.');
      }
      await updateApplication({ applicationID: applicationId, data: applicationPayload as any }).unwrap();
      await refresh();
      return applicationId;
    }
    const created = await createApplication({ ...applicationPayload, stage } as any).unwrap();
    setSelectedId(created.application_id);
    loadedRef.current = '';
    await refresh();
    return created.application_id;
  };

  const handleGenerate = async (event: FormEvent) => {
    event.preventDefault();
    setNotice(null);
    try {
      const id = await ensureDraft();
      const coResearchers: Record<string, string> = {};
      applicantProponents.slice(0, 5).forEach((item, index) => {
        coResearchers[`co_researcher${index + 1}`] = item.name;
      });
      const documentPayload = {
        ...applicationPayload,
        ...coResearchers,
        application_id: id,
        datetime_defense: documentDateValue(form.datetime_defense),
      };
      const url = stage === 'concept'
        ? await generateConcept(documentPayload as any).unwrap()
        : stage === 'proposal'
          ? await generateProposal(documentPayload as any).unwrap()
          : await generateFinal(documentPayload as any).unwrap();
      setPreviewUrl(url);
      toast.success('Application document generated.');
    } catch (error) {
      setNotice({ type: 'err', text: errorText(error) });
      toast.error('Unable to generate the application.');
    }
  };

  const handleSubmit = async () => {
    setNotice(null);
    try {
      // Submitting is the save action: persist the current values first so the
      // student never has to click a separate "save" button.
      const id = await ensureDraft();
      await submitApplication(id).unwrap();
      await refresh();
      toast.success('Application saved and submitted for panel review.');
    } catch (error) {
      setNotice({ type: 'err', text: errorText(error) });
    }
  };

  const handleRevision = async () => {
    if (!applicationId) return;
    setNotice(null);
    try {
      await reviseApplication(applicationId).unwrap();
      loadedRef.current = '';
      await refresh();
      toast.success('New revision attempt started.');
    } catch (error) {
      setNotice({ type: 'err', text: errorText(error) });
    }
  };

  const handleSignedForm = async () => {
    if (!applicationId) return;
    if (!application?.signed_form_ready) {
      toast.info(application?.signed_form_reason || 'The official form unlocks after every panelist approves and signs.');
      return;
    }
    try {
      const blob = await getSignedForm(applicationId).unwrap();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `defense_application_${applicationId}.docx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      toast.error(errorText(error));
    }
  };

  const editable = !application || application.permissions?.can_edit !== false;
  const formComplete = Boolean(
    form.department
      && form.research_title.trim()
      && form.lead_researcher.trim()
      && form.lead_contactno.trim()
      && form.datetime_defense
      && form.place_defense.trim()
      && form.documenter.trim()
      && applicantProponents.length >= 3
  );
  const signedFormReady = Boolean(application?.signed_form_ready);
  const confirmations = application?.panel_confirmations;
  const confirmedCount = confirmations?.accepted.length ?? application?.panel_readiness.accepted.length ?? 0;
  const assignedCount = confirmations?.count ?? application?.panel_readiness.count ?? 0;
  const pendingConfirmations = confirmations?.pending ?? application?.panel_readiness.pending ?? [];
  const declinedConfirmations = confirmations?.declined ?? application?.panel_readiness.declined ?? [];
  const allConfirmed = confirmations?.all_accepted ?? application?.panel_readiness.all_accepted ?? false;
  const approvalsByFaculty = new Map(
    (application?.approvals ?? [])
      .filter((approval) => approval.attempt === application?.attempt)
      .map((approval) => [approval.faculty_id, approval])
  );
  const canSubmit = Boolean(
    editable
      && stageState?.available
      && formComplete
      && (application
        ? application.status === 'draft'
          && application.permissions?.can_submit
          && application.submit_blockers.length === 0
        : true)
  );
  const needsRevision = Boolean(application && ['rejected', 'revision_required'].includes(application.status));
  const gate = application?.stage_gate ?? (stageState && !stageState.available
    ? {
        stage,
        prerequisites: stageState.requires,
        completed: [],
        satisfied: false,
        missing: stageState.requires,
        message: stageState.reason || 'Complete and approve the previous workflow stage first.',
      }
    : null);

  const preview = previewUrl ? `${previewUrl}#toolbar=0` : null;

  return (
    <Layout>
      <DashboardShell sidebar={<Sidebar />} notificationsHref="/user#notifications" dashboardHref="/user" maxWidth="max-w-5xl">
        <div className="mb-4 flex items-center justify-end">
          <Link href="/user/defense-application" className="rk-link inline-flex items-center gap-1.5 !text-xs">
            <FiArrowLeft size={13} aria-hidden /> All applications
          </Link>
        </div>
        <DashboardHeader
          eyebrow="Academic workflow"
          title={STAGE_TITLES[stage]}
          subtitle="Complete the research details, review your assigned panel, and submit once every panelist has accepted."
        />

        {(statusLoading || appsLoading) && (
          <div className="mb-6 space-y-3" role="status" aria-label="Loading defense application">
            <div className="rk-skeleton h-40 w-full" />
            <div className="rk-skeleton h-64 w-full" />
          </div>
        )}

        {notice && (
          <div className="mb-6">
            <Notice
              tone={notice.type === 'ok' ? 'success' : 'error'}
              title={notice.type === 'ok' ? 'Saved' : 'Action needed'}
              message={notice.text}
            />
          </div>
        )}

              {application && (
                <section className="rk-card mb-6 p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="font-sans text-base font-bold text-ink">Workflow status</h2>
                      <p className="mt-1 text-xs text-mutedSlate">
                        Attempt {application.attempt} · {application.stage_label} · {application.department || 'No department'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={application.status} />
                      <button type="button" onClick={() => void refresh()} className="rk-btn-secondary rk-btn-sm">
                        <FiRefreshCw size={13} aria-hidden /> Refresh status
                      </button>
                    </div>
                  </div>

                  {gate && !gate.satisfied && (
                    <div className="mt-4 rounded-xl bg-warning/10 px-4 py-3 text-xs font-semibold text-[#7c4a08]">
                      <p>{gate.message}</p>
                      {gate.missing.includes('panel_nomination') && (
                        <Link href="/user/panel-nomination" className="rk-link mt-2 inline-flex items-center gap-1 !text-xs">
                          Open Panel Nomination <FiArrowLeft size={12} className="rotate-180" aria-hidden />
                        </Link>
                      )}
                    </div>
                  )}
                  {!!application.decision_reason && !['recommended', 'approved'].includes(application.status) && (
                    <p className="mt-4 rounded-xl bg-danger/10 px-4 py-3 text-xs font-semibold text-[#9c2b2b]">
                      Decision: {application.decision_reason}
                    </p>
                  )}

                  {application.status === 'recommended' && (
                    <p className="mt-4 rounded-xl border border-brandNavy-100 bg-brandNavy-50 px-4 py-3 text-xs font-semibold text-brandNavy">
                      Recommended by the Department Head. This defense is not finally approved until the Dean approves it.
                    </p>
                  )}

                  <div className="mt-5">
                    <ApprovalProgress application={application} />
                  </div>

                  <div className="mt-5 grid gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-brandBorder bg-brandSurface/60 p-4">
                      <h3 className="flex items-center gap-2 font-sans text-sm font-bold text-ink"><FiUsers size={16} className="text-brandNavy" aria-hidden /> Assigned panel</h3>
                      {application.panel.length === 0 ? (
                        <p className="mt-2 text-xs text-mutedSlate">No panelists assigned yet. The Department Head assigns panelists for your department.</p>
                      ) : (
                        <ul className="mt-3 space-y-2">
                          {application.panel.map((member) => {
                            const approval = approvalsByFaculty.get(member.faculty_id);
                            const approvalStatus = approval?.status ?? 'pending';
                            return (
                              <li key={member.assignment_id} className="rounded-lg bg-white px-3 py-2 text-xs ring-1 ring-brandBorder">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-semibold text-ink">
                                    {member.name} <span className="font-normal text-mutedSlate/70">· {member.position_label}</span>
                                  </span>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <StatusBadge status={member.response} />
                                    <StatusBadge status={approvalStatus} label={approvalStatus === 'revision_required' ? 'revision' : approvalStatus} />
                                  </div>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                    <div className="rounded-xl border border-brandBorder bg-brandSurface/60 p-4">
                      <h3 className="flex items-center gap-2 font-sans text-sm font-bold text-ink"><FiCheckCircle size={16} className="text-brandNavy" aria-hidden /> Panel confirmation · {application.stage_label}</h3>
                      <p className="mt-2 text-xs text-mutedSlate">
                        {confirmedCount} of {assignedCount || 0} assigned member(s) confirmed this stage.
                        {allConfirmed
                          ? ' Every member, including the adviser, accepted the invitation.'
                          : ' Every assigned member must accept before you can submit this defense.'}
                      </p>
                      <div className="mt-3 space-y-1 text-xs">
                        {!!pendingConfirmations.length && (
                          <p className="text-[#7c4a08]">Pending confirmation: {pendingConfirmations.join(', ')}</p>
                        )}
                        {!!declinedConfirmations.length && (
                          <p className="text-[#9c2b2b]">Declined: {declinedConfirmations.join(', ')}</p>
                        )}
                        {!!confirmations?.approved.length && (
                          <p className="text-[#0c5c3f]">Approved: {confirmations.approved.join(', ')}</p>
                        )}
                        {!!confirmations?.rejected.length && (
                          <p className="text-[#9c2b2b]">Needs revision / rejected: {confirmations.rejected.join(', ')}</p>
                        )}
                        {application.panel_locked && <p className="font-semibold text-mutedSlate">Panel is locked for this attempt.</p>}
                      </div>
                      {application.schedule && (
                        <p className="mt-3 border-t border-brandBorder pt-3 text-xs text-mutedSlate">
                          <FiClock className="mr-1 inline" aria-hidden />
                          {application.schedule.date} · {application.schedule.start_time}–{application.schedule.end_time} · {application.schedule.venue_or_link}
                          <span className="ml-1.5"><StatusBadge status={application.schedule.status} withDot={false} /></span>
                        </p>
                      )}
                    </div>
                  </div>

                  {!!application.faculty_roster?.length && (
                    <div className="mt-4 rounded-xl border border-brandNavy-100 bg-brandNavy-50/50 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="flex items-center gap-2 font-sans text-sm font-bold text-ink">
                          <FiUsers size={16} className="text-brandNavy" aria-hidden /> Approved panel roster (read-only)
                        </h3>
                        {!!application.nomination_id && (
                          <Link
                            href={`/user/panel-nomination?nomination_id=${application.nomination_id}`}
                            className="rk-link !text-xs"
                          >
                            View nomination #{application.nomination_id}
                          </Link>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-mutedSlate">
                        Snapshot copied from the approved Panel Nomination. It is frozen for this submission.
                      </p>
                      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                        {application.faculty_roster.map((member, index) => (
                          <li key={`${member.role}-${member.faculty_id}-${index}`} className="rounded-lg bg-white px-3 py-2 text-xs ring-1 ring-brandBorder">
                            <span className="font-semibold text-ink">{member.name}</span>
                            <span className="text-mutedSlate/70"> · {member.label || member.role}</span>
                            {!!member.title && <span className="text-mutedSlate/70"> · {member.title}</span>}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>
              )}

              <div className="rk-card overflow-hidden">
                <div className="flex items-center gap-4 border-b border-brandBorder bg-brandSurface/50 px-5 py-5 sm:px-6">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brandNavy-50 text-brandNavy"><FiFileText size={22} aria-hidden /></div>
                  <div>
                    <h2 className="font-sans text-lg font-bold text-ink">{preview ? 'Application Preview' : 'Defense Details'}</h2>
                    <p className="mt-0.5 text-xs text-mutedSlate">{preview ? 'Review your generated document.' : 'Fields marked with * are required.'}</p>
                  </div>
                </div>

                {preview ? (
                  <div className="p-5 sm:p-8">
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                      <h3 className="font-sans font-bold text-ink">Generated Application</h3>
                      <button type="button" onClick={() => setPreviewUrl(null)} className="rk-btn-secondary rk-btn-sm">
                        <FiX size={14} aria-hidden /> Close preview
                      </button>
                    </div>
                    <iframe src={preview} title={`${stage} defense application preview`} className="h-[650px] w-full rounded-xl border border-brandBorder bg-brandSurface" />
                    <div className="mt-6 flex flex-wrap justify-end gap-3">
                      <button type="button" onClick={() => setPreviewUrl(null)} className="rk-btn-secondary">
                        <FiArrowLeft size={16} aria-hidden /> Back to form
                      </button>
                      {signedFormReady ? (
                        <button type="button" onClick={() => void handleSignedForm()} disabled={!applicationId} className="rk-btn-primary disabled:opacity-50">
                          <FiDownload size={16} aria-hidden /> Download signed form
                        </button>
                      ) : (
                        <p className="max-w-sm text-right text-xs font-semibold text-[#7c4a08]">
                          {application?.signed_form_reason || 'The official signed form becomes downloadable only after every panelist approves and signs.'}
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleGenerate} className="space-y-10 p-5 sm:p-8">
                    <section className="space-y-5">
                      <div className="flex items-center gap-3 border-b border-brandBorder pb-4"><FiFileText size={20} className="text-brandNavy" /><h3 className="font-sans text-lg font-bold text-ink">Research Information</h3></div>
                      <div>
                        <label htmlFor="department" className={labelClass}>Department *</label>
                        <select id="department" name="department" value={form.department} onChange={changeField} required disabled={!editable || busy} className={inputClass}>
                          <option value="">Select Department</option>
                          {departmentOptions.map((department) => (
                            <option key={department.value} value={department.value}>{department.label}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="research_title" className={labelClass}>Research Title *</label>
                        <input id="research_title" name="research_title" value={form.research_title} onChange={changeField} required disabled={!editable || busy} className={inputClass} placeholder="Enter your research title" />
                      </div>
                    </section>

                    <section className="space-y-5">
                      <div className="flex items-center gap-3 border-b border-brandBorder pb-4"><FiUsers size={20} className="text-brandNavy" /><h3 className="font-sans text-lg font-bold text-ink">Research Team</h3></div>
                      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                        <div>
                          <label htmlFor="lead_researcher" className={labelClass}>Lead Researcher *</label>
                          <input id="lead_researcher" name="lead_researcher" value={form.lead_researcher} onChange={changeField} required disabled={!editable || busy} className={inputClass} />
                        </div>
                        <div>
                          <label htmlFor="lead_contactno" className={labelClass}>Contact Number *</label>
                          <input id="lead_contactno" name="lead_contactno" type="tel" value={form.lead_contactno} onChange={changeField} required disabled={!editable || busy} className={inputClass} placeholder="09XXXXXXXXX" />
                        </div>
                      </div>
                      <div>
                        <div className="mb-3 flex items-center justify-between">
                          <h4 className="font-sans text-sm font-bold text-ink">Research Proponents</h4>
                          <button type="button" onClick={addProponent} disabled={!editable || busy} className="rk-btn-secondary rk-btn-sm disabled:opacity-50">
                            <FiPlus size={13} aria-hidden /> Add proponent
                          </button>
                        </div>
                        <p className="mb-3 text-xs text-mutedSlate">Three rows are provided by default. Add more when your research group has additional proponents.</p>
                        <div className="grid grid-cols-1 gap-3">
                          {proponents.map((row, index) => (
                            <div key={row.id} className="flex items-start gap-3 rounded-xl border border-brandBorder bg-brandSurface/60 p-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brandNavy-50 text-xs font-bold text-brandNavy">{index + 1}</div>
                              <div className="min-w-0 flex-1">
                                <label htmlFor={`proponent-name-${row.id}`} className="rk-label">Full name</label>
                                <input id={`proponent-name-${row.id}`} value={row.name} onChange={(e) => changeProponent(row.id, 'name', e.target.value)} disabled={!editable || busy} className={inputClass} placeholder="Full name" />
                                <label htmlFor={`proponent-email-${row.id}`} className="rk-label mt-2">Email (optional)</label>
                                <input id={`proponent-email-${row.id}`} value={row.email} onChange={(e) => changeProponent(row.id, 'email', e.target.value)} disabled={!editable || busy} className={inputClass} placeholder="name@example.com" />
                              </div>
                              {proponents.length > 3 && (
                                <button type="button" onClick={() => removeProponent(row.id)} aria-label={`Remove proponent ${index + 1}`} className="rounded-lg p-2 text-danger hover:bg-danger/10" disabled={!editable || busy}>
                                  <FiTrash2 size={16} />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </section>

                    <section className="space-y-5">
                      <div className="flex items-center gap-3 border-b border-brandBorder pb-4"><FiCalendar size={20} className="text-brandNavy" /><h3 className="font-sans text-lg font-bold text-ink">Defense Schedule</h3></div>
                      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                        <div>
                          <label htmlFor="datetime_defense" className={labelClass}>Defense Date &amp; Time *</label>
                          <input id="datetime_defense" name="datetime_defense" type="datetime-local" value={form.datetime_defense} onChange={changeField} required disabled={!editable || busy} className={inputClass} />
                        </div>
                        <div>
                          <label htmlFor="place_defense" className={labelClass}>Defense Venue *</label>
                          <input id="place_defense" name="place_defense" value={form.place_defense} onChange={changeField} required disabled={!editable || busy} className={inputClass} placeholder="Room or venue" />
                        </div>
                      </div>
                    </section>

                    <section className="space-y-5">
                      <div className="flex items-center gap-3 border-b border-brandBorder pb-4"><FiUsers size={20} className="text-brandNavy" /><h3 className="font-sans text-lg font-bold text-ink">Approved Panel Roster</h3></div>
                      <p className="text-sm leading-6 text-mutedSlate">
                        These members and roles come from your approved Panel Nomination. Defense forms are
                        read-only and use the same people in the same order; panel invitations and acceptance
                        are managed separately.
                      </p>
                      {!!application?.faculty_roster?.length ? (
                        <ul className="grid grid-cols-1 gap-3">
                          {application.faculty_roster.map((member, index) => (
                            <li key={`${member.role}-${member.faculty_id}-${index}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brandBorder bg-brandSurface/60 px-4 py-3 text-xs">
                              <span className="font-bold text-ink">{member.name}</span>
                              <span className="text-mutedSlate">{member.label || member.role}{member.title ? ` · ${member.title}` : ''}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <div className="rounded-xl border border-dashed border-brandBorder bg-brandSurface px-4 py-5 text-xs text-mutedSlate">
                          No approved roster is attached to this application yet.
                          {!!application?.nomination_id && (
                            <Link href={`/user/panel-nomination?nomination_id=${application.nomination_id}`} className="rk-link ml-1 !text-xs">
                              Open the nomination
                            </Link>
                          )}
                        </div>
                      )}
                    </section>

                    <section className="space-y-5">
                      <div className="border-b border-brandBorder pb-4"><h3 className="font-sans text-lg font-bold text-ink">Documentation</h3></div>
                      <div>
                        <label htmlFor="documenter" className={labelClass}>Documenter *</label>
                        <input id="documenter" name="documenter" value={form.documenter} onChange={changeField} required disabled={!editable || busy} className={inputClass} placeholder="Enter documenter's full name" />
                      </div>
                    </section>

                    <div className="space-y-4 border-t border-brandBorder pt-7">
                      {!!application?.submit_blockers?.length && (
                        <div className="rounded-xl border border-warning/40 bg-warning/10 p-4">
                          <p className="text-sm font-bold text-[#7c4a08]">Submission is locked until these items are resolved:</p>
                          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#7c4a08]">
                            {application.submit_blockers.map((reason) => <li key={reason}>{reason}</li>)}
                          </ul>
                        </div>
                      )}
                      <div className="flex flex-wrap justify-end gap-3">
                        {needsRevision && (
                          <button type="button" onClick={() => void handleRevision()} disabled={busy} className="rk-btn-amber disabled:opacity-50">
                            <FiRefreshCw size={16} aria-hidden /> Start revision
                          </button>
                        )}
                        {application && signedFormReady && (
                          <button type="button" onClick={() => void handleSignedForm()} disabled={!applicationId} className="rk-btn-secondary">
                            <FiDownload size={16} aria-hidden /> Official form (signed)
                          </button>
                        )}
                        {application && !signedFormReady && (
                          <p className="max-w-sm text-xs font-semibold text-[#7c4a08]">
                            {application.signed_form_reason || 'The official signed form unlocks after every panelist approves.'}
                          </p>
                        )}
                        <button type="submit" disabled={!editable || busy || !stageState?.available} className="rk-btn-secondary disabled:opacity-50">
                          {generating ? <Spinner sm /> : <><FiFileText size={16} aria-hidden /> Preview form</>}
                        </button>
                        <button type="button" onClick={() => void handleSubmit()} disabled={!canSubmit || busy} className="rk-btn-amber px-6 disabled:cursor-not-allowed disabled:opacity-50">
                          {submitting ? <Spinner sm /> : <><FiCheckCircle size={16} aria-hidden /> Submit application</>}
                        </button>
                      </div>
                    </div>
                  </form>
                )}
              </div>

              {applicationId && application?.panel?.length ? (
                <div className="mt-6">
                  <AssignmentManager
                    mode="application"
                    applicationId={applicationId}
                    department={application.department}
                    assignments={application.panel.map((member) => ({
                      assignmentId: member.assignment_id,
                      role: member.position,
                      label: member.position_label,
                      facultyId: member.faculty_id,
                      name: member.name,
                      response: member.response,
                    }))}
                    canDirectReplace={canDirectReplace}
                    canReplaceAdviser={canReplaceAdviser}
                    canRequest={!canDirectReplace}
                    onChanged={() => void refresh()}
                  />
                </div>
              ) : null}

              {applicationId ? (
                <div className="mt-6">
                  <ApplicationRevisionItemsCard applicationID={applicationId} />
                </div>
              ) : null}

              <p className="mt-6 text-center text-xs text-mutedSlate/70">
                Defense applications follow the approved Panel Nomination → Concept → Proposal → Final → Manuscript sequence.
              </p>
      </DashboardShell>
    </Layout>
  );
}
