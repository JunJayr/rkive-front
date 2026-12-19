'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { toast } from 'react-toastify';
import {
  FiArrowLeft,
  FiCalendar,
  FiCheckCircle,
  FiChevronDown,
  FiDownload,
  FiFileText,
  FiRefreshCw,
  FiUser,
  FiUsers,
  FiX,
} from 'react-icons/fi';

import {
  useGetWorkflowStatusQuery,
  useGetFacultyQuery,
  useGetPanelNominationQuery,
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
import { departmentsMatch, facultyDepartmentValue } from './facultyGroups';
import { card, heading, disclosure, chevron, Table, Cell, Subheading, TeamTable, TeamEditor } from './ApplicationLayout';
import { DefenseStatus, PanelApprovals } from './DefenseStatus';
import { Documents } from './ReviewContent';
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

function Information({ entries }: { entries: [string, string][] }) {
  return (
    <dl className="grid gap-3 text-sm text-ink sm:grid-cols-3">
      {entries.map(([label, value]) => (
        <div key={label}>
          <dt className="mb-1 text-xs font-medium text-mutedSlate">{label}</dt>
          <dd className="break-words font-semibold">{value || '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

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
  const { leadResearcher: registeredLead, department: registeredDepartment, proponents: registeredProponents, isLoading: registrationLoading } = useRegisteredStudentInfo();
  const { data: workflowStatus, isLoading: statusLoading, isError: statusError, refetch: refetchWorkflow } = useGetWorkflowStatusQuery(undefined, { refetchOnMountOrArgChange: true });
  const { currentData: applications, isLoading: appsLoading, isError: appsError, refetch: refetchApplications } = useGetApplicationsQuery({ stage });

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const stageState = workflowStatus?.stages.find((item) => item.key === stage);
  const discoveredId = stageState ? stageState.application_id : applications?.[0]?.application_id;
  const applicationId = selectedId ?? discoveredId;

  const { currentData: application, isError: failed, refetch: refetchApplication } = useGetApplicationQuery(applicationId ?? 0, {
    skip: !applicationId,
  });
  const nominationId = application ? application.nomination_id : workflowStatus?.stages.find(item => item.key === 'panel_nomination')?.nomination_id;
  const { currentData: nomination } = useGetPanelNominationQuery(nominationId ?? 0, { skip: !!applicationId || !nominationId });
  const roster = application?.faculty_roster ?? (nomination?.status === 'approved' ? nomination.faculty_roster : []);
  const { data: faculty = [] } = useGetFacultyQuery(undefined, { skip: !roster.length });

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
  ]);
  const nextProponentId = useRef(2);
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

  // The generator saves a PDF or DOCX, including when preview created the draft.
  useEffect(() => {
    if (previewUrl && applicationId) void refetchApplication();
  }, [previewUrl, applicationId, refetchApplication]);

  useEffect(() => {
    if (!application) return;
    const marker = `${application.application_id}:${application.attempt}:${application.status}`;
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
    setProponents(saved.length ? saved : [{ id: nextProponentId.current++, name: '', email: '' }]);
  }, [application]);

  // The server selects the approved predecessor by group, independently of title edits.
  const prefill = stageState?.prefill;
  useEffect(() => {
    if (!stageState?.available || registrationLoading || application || applicationId || seededRegistrationRef.current) return;
    if (!prefill && !registeredLead && !registeredDepartment) return;
    seededRegistrationRef.current = true;
    setForm((prev) => ({
      ...prev,
      department: prev.department || prefill?.department || registeredDepartment || '',
      lead_researcher: prev.lead_researcher || prefill?.lead_researcher || registeredLead || '',
      lead_contactno: prev.lead_contactno || prefill?.lead_contactno || '',
      research_title: prev.research_title || prefill?.research_title || '',
    }));
  }, [registrationLoading, application, applicationId, registeredLead, registeredDepartment, stageState?.available, prefill]);

  useEffect(() => {
    if (!stageState?.available || application || applicationId || seededProponentsRef.current) return;
    const source = prefill?.proponents ?? registeredProponents;
    if (source.length === 0) return;
    setProponents((prev) => {
      const hasUserInput = prev.some((row) => row.name.trim() || row.email.trim());
      if (hasUserInput) {
        seededProponentsRef.current = true;
        return prev;
      }
      seededProponentsRef.current = true;
      const seeded = source.map((item, index) => ({
        id: index + 1,
        name: item.name || '',
        email: item.email || '',
      }));
      nextProponentId.current = seeded.length + 1;
      return seeded;
    });
  }, [application, applicationId, registeredProponents, stageState?.available, prefill]);

  const refresh = async () => {
    await Promise.all([refetchWorkflow(), refetchApplications(), applicationId ? refetchApplication() : Promise.resolve()]);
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
    setProponents((prev) => (prev.length <= 1 ? prev : prev.filter((row) => row.id !== id)));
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
      await updateApplication({ applicationID: applicationId, data: applicationPayload }).unwrap();
      await refresh();
      return applicationId;
    }
    const created = await createApplication({ ...applicationPayload, stage, nomination_id: nominationId }).unwrap();
    setSelectedId(created.application_id);
    loadedRef.current = '';
    await refresh();
    return created.application_id;
  };

  const handleGenerate = async (event: FormEvent) => {
    event.preventDefault();
    if (!editable || busy || !stageState?.available) return;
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
      setPreviewUrl(null);
      await refresh();
      toast.success('Application submitted for adviser endorsement.');
    } catch (error) {
      setNotice({ type: 'err', text: errorText(error) });
    }
  };

  const handleRevision = async () => {
    if (!applicationId) return;
    setNotice(null);
    try {
      const revised = await reviseApplication(applicationId).unwrap();
      // Carry edits into the new draft; preview or submit will persist them.
      loadedRef.current = `${revised.application_id}:${revised.attempt}:${revised.status}`;
      setPreviewUrl(null);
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

  const needsRevision = Boolean(application && ['rejected', 'revision_required'].includes(application.status));
  const editable = application ? !!application.permissions?.can_edit && (application.status === 'draft' || needsRevision)
    : !applicationId && !!stageState?.available;
  const formComplete = Boolean(
    form.department
      && form.research_title.trim()
      && form.lead_researcher.trim()
      && form.lead_contactno.trim()
      && form.datetime_defense
      && form.place_defense.trim()
      && form.documenter.trim()
      && applicantProponents.length >= 1
  );
  const signedFormReady = Boolean(application?.signed_form_ready);
  const completeRoster = roster.some(m => m.role === 'adviser') && roster.some(m => m.role === 'panel_chair')
    && new Set(roster.map(m => m.faculty_id)).size >= 4;
  const canSubmit = Boolean(
    editable
      && completeRoster
      && stageState?.available
      && formComplete
      && (application
        ? application.status === 'draft'
          && application.permissions?.can_submit
          && application.submit_blockers.length === 0
        : true)
  );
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

  const lead = form.lead_researcher.trim();
  const people = proponents.filter(person => person.name.trim());
  const leadIndex = people.findIndex(person => person.name.trim().toLowerCase() === lead.toLowerCase());
  if (lead && leadIndex < 0) people.unshift({ id: 0, name: lead, email: application?.student_email || '' });
  const schedule = application?.schedule;
  const proposed = form.datetime_defense ? new Date(form.datetime_defense) : null;
  const blockers = application?.status === 'draft' && stageState?.available ? application.submit_blockers : [];
  const canManageAssignments = !nominationId && canDirectReplace && !application?.panel_locked && (isDeanUser || application?.status !== 'approved');
  const field = (name: keyof FormState, label: string, type = 'text', placeholder?: string) => (
    <div>
      <label htmlFor={name} className="rk-label">{label} <span className="text-danger">*</span></label>
      <input id={name} name={name} type={type} value={form[name]} onChange={changeField}
        required disabled={busy} className="rk-input" placeholder={placeholder} />
    </div>
  );
  const details = (
    <div className="mt-4 space-y-5 border-t border-brandBorder pt-4">
      <section>
        <Subheading icon={<FiFileText aria-hidden />}>Research Information</Subheading>
        {editable ? <>
          {field('research_title', 'Research Title', 'text', 'Enter your research title')}
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="department" className="rk-label">Department <span className="text-danger">*</span></label>
              <select id="department" name="department" value={form.department} onChange={changeField} required disabled={busy} className="rk-input">
                <option value="">Select Department</option>
                {departmentOptions.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </div>
            {field('lead_researcher', 'Lead Researcher', 'text', 'Full name')}
            {field('lead_contactno', 'Contact Number', 'tel', '09XXXXXXXXX')}
          </div>
        </> : <>
          <p className="rk-section-title mb-4 break-words">{form.research_title || '—'}</p>
          <Information entries={[['Department', form.department], ['Lead Researcher', lead], ['Contact Number', form.lead_contactno]]} />
        </>}
      </section>
      {editable ? <TeamEditor title="Research Team" {...{ proponents, busy, changeProponent, addProponent, removeProponent }} /> : (
        <section>
          <Subheading icon={<FiUsers aria-hidden />}>Research Team</Subheading>
          <TeamTable people={people} lead={lead} leadIndex={leadIndex} />
        </section>
      )}
      <section>
        <Subheading icon={<FiCalendar aria-hidden />}>Defense Schedule</Subheading>
        {schedule && <p className="mb-2 text-xs font-semibold text-mutedSlate">Requested schedule</p>}
        {editable ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {field('datetime_defense', 'Defense Date & Time', 'datetime-local')}
            {field('place_defense', 'Venue or Link', 'text', 'Room or meeting link')}
          </div>
        ) : (
          <Information entries={[
            ['Date', proposed?.toLocaleDateString(undefined, { dateStyle: 'long' }) || application?.datetime_defense || ''],
            ['Time', proposed?.toLocaleTimeString(undefined, { timeStyle: 'short' }) || ''],
            ['Venue or Link', form.place_defense],
          ]} />
        )}
        {schedule && <div className="mt-3 space-y-2">
          <StatusBadge status={schedule.status} label={`${schedule.status} schedule`} />
          <Information entries={[['Date', schedule.date], ['Time', `${schedule.start_time}–${schedule.end_time}`], ['Venue or Link', schedule.venue_or_link]]} />
          {schedule.conflicts?.map(conflict => <p key={conflict.schedule_id} className="text-xs text-danger">
            Schedule conflict: {conflict.date} · {conflict.start_time}–{conflict.end_time} · {conflict.conflicting_panelists.join(', ')}
          </p>)}
        </div>}
      </section>
      <section>
        <Subheading icon={<FiUser aria-hidden />}>Approved Panel Roster</Subheading>
        {roster.length ? (
          <Table title="Approved panel roster" columns={['Role', 'Faculty Member', 'Department']}>
            {roster.map(member => {
              const person = faculty.find(item => item.facultyID === member.faculty_id);
              return (
                <tr key={`${member.role}-${member.faculty_id}`}>
                  <Cell label="Role">{member.label || member.role}</Cell>
                  <Cell label="Faculty Member"><strong>{member.name || person?.name || '—'}</strong>{member.title && ` · ${member.title}`}</Cell>
                  <Cell label="Department">{(person && facultyDepartmentValue(person)) || '—'}</Cell>
                </tr>
              );
            })}
          </Table>
        ) : null}
        {!completeRoster && <p className="text-sm text-mutedSlate">Ask your adviser to complete the panel roster before submitting.</p>}
        {!!nominationId && <Link href={`/user/panel-nomination?nomination_id=${nominationId}`} className="rk-link mt-2 inline-flex !text-xs">View nomination #{nominationId}</Link>}
        {!!application?.panel.length && canManageAssignments && (
          <details className="mt-2 text-xs">
            <summary className={`${disclosure} py-2 font-semibold text-brandNavy`}>
              Manage assignments <FiChevronDown aria-hidden />
            </summary>
            <AssignmentManager mode="application" applicationId={application.application_id} department={application.department}
              assignments={application.panel.map(member => ({
                assignmentId: member.assignment_id, role: member.position, label: member.position_label,
                facultyId: member.faculty_id, name: member.name,
              }))}
              canDirectReplace={canManageAssignments} canReplaceAdviser={!nominationId && canReplaceAdviser}
              canRequest={false} onChanged={() => void refresh()}>
              {actions => <ul className="divide-y divide-brandBorder">
                {application.panel.map(member => (
                  <li key={member.assignment_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span>{member.position_label} · {member.name}</span>{actions(member.assignment_id)}
                  </li>
                ))}
              </ul>}
            </AssignmentManager>
          </details>
        )}
      </section>
      <section>
        <Subheading icon={<FiFileText aria-hidden />}>Documentation</Subheading>
        {editable ? field('documenter', 'Documenter', 'text', 'Full name') : <Information entries={[['Documenter', form.documenter]]} />}
        {application?.pdf_file && application.permissions?.can_view && (
          <Documents inline generatedUrl={editable ? preview : null} onClose={() => setPreviewUrl(null)}
            key={`${application.application_id}-${application.attempt}-${application.pdf_file}-${preview}`}
            path={`application/${application.application_id}/${application.attempt}`} file={application.pdf_file} />
        )}
        {application && <ApplicationRevisionItemsCard inline applicationID={application.application_id} />}
        {editable && !!blockers.length && (
          <ul className="mt-3 list-disc space-y-1 rounded-md bg-warning/10 py-3 pl-8 pr-3 text-xs text-[#7c4a08]">
            {blockers.map(reason => <li key={reason}>{reason}</li>)}
          </ul>
        )}
        {!editable && !signedFormReady && application?.signed_form_reason && (
          <p className="mt-3 text-xs text-mutedSlate">{application.signed_form_reason}</p>
        )}
        {preview && editable && !application?.pdf_file && <div className="mt-3">
          <button type="button" className="rk-btn-secondary rk-btn-sm mb-2" onClick={() => setPreviewUrl(null)}><FiX aria-hidden /> Close preview</button>
          <iframe src={preview} title={`${stage} defense application preview`} className="h-[65dvh] w-full rounded-lg border border-brandBorder" />
        </div>}
        <div className="mt-4 flex flex-wrap justify-end gap-3 empty:hidden">
          {signedFormReady && application?.permissions?.can_view && (
            <button type="button" onClick={() => void handleSignedForm()} className="rk-btn-primary">
              <FiDownload aria-hidden /> Download Signed Official Form
            </button>
          )}
          {editable && <>
            <button type="submit" disabled={busy || !stageState?.available} className="rk-btn-secondary disabled:opacity-50">
              {generating ? <Spinner sm /> : <><FiFileText aria-hidden /> Preview form</>}
            </button>
            {needsRevision ? (
              <button type="button" onClick={() => void handleRevision()} disabled={busy} className="rk-btn-amber disabled:opacity-50">
                <FiRefreshCw aria-hidden /> Start revision
              </button>
            ) : (
              <button type="button" onClick={() => void handleSubmit()} disabled={!canSubmit || busy} className="rk-btn-amber disabled:opacity-50">
                {submitting ? <Spinner sm /> : <><FiCheckCircle aria-hidden /> Submit application</>}
              </button>
            )}
          </>}
        </div>
      </section>
    </div>
  );

  return (
    <Layout>
      <DashboardShell sidebar={<Sidebar />} notificationsHref="/user/notifications" dashboardHref="/user" maxWidth="max-w-5xl">
        <DashboardHeader eyebrow={`Academic workflow · Stage ${{ concept: 2, proposal: 3, final: 4 }[stage]}`} title={STAGE_TITLES[stage]}>
          <Link href="/user/defense-application" className="rk-link inline-flex items-center gap-1.5 !text-xs">
            <FiArrowLeft aria-hidden /> All applications
          </Link>
        </DashboardHeader>
        <div className="space-y-4">
          {notice && <Notice tone={notice.type === 'ok' ? 'success' : 'error'}
            title={notice.type === 'ok' ? 'Saved' : 'Action needed'} message={notice.text} />}
          {(failed || statusError || appsError) && !application ? <Notice tone="error" title="Unable to load the application" onRetry={() => void refresh()} />
            : statusLoading || appsLoading || (!!applicationId && !application) ? (
              <div className="rk-skeleton h-64 w-full" role="status" aria-label="Loading defense application" />
            ) : <>
              <DefenseStatus app={application} stage={stage} workflow={workflowStatus} gate={gate} refresh={refresh} />
              <PanelApprovals app={application} />
              {editable ? (
                <section className={card} aria-labelledby="details-title">
                  <h2 className={heading} id="details-title">Defense Application Details</h2>
                  <form onSubmit={handleGenerate} onChange={() => setPreviewUrl(null)}>{details}</form>
                </section>
              ) : (
                <details className={`group ${card}`} open>
                  <summary className={disclosure}>
                    <h2 className={heading}>Defense Application Details</h2>
                    <FiChevronDown aria-hidden className={chevron} />
                  </summary>
                  {details}
                </details>
              )}
            </>}
        </div>
      </DashboardShell>
    </Layout>
  );
}
