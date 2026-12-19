'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, FileText } from 'lucide-react';

import PanelSidebar from '@/components/common/panel/Sidebar';
import PanelBreadcrumbs from '@/components/common/panel/PanelBreadcrumbs';
import { AcademicReviewTools } from '@/components/common/academic/AcademicWorkflowTools';
import { ActionSpinner, EmptyState, Notice, StatusBadge } from '@/components/common/Feedback';
import ApprovalProgress from '@/components/common/workflow/ApprovalProgress';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Panel from '@/components/common/workflow/Panel';
import { formatDateTime, workflowErrorText } from '@/components/common/workflow/errors';
import {
  useGetPanelStudentDetailQuery,
  useGetUserProfileQuery,
} from '@/redux/features/authApiSlice';

function Field({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div>
      <dt className="text-[11px] font-bold uppercase tracking-wide text-mutedSlate">{label}</dt>
      <dd className="mt-0.5 text-sm font-semibold text-ink">{value === '' || value === null || value === undefined ? '—' : value}</dd>
    </div>
  );
}

export default function PanelStudentDetailPage() {
  const params = useParams();
  const applicationId = Number(params?.id);
  const validId = Number.isInteger(applicationId) && applicationId > 0;
  const { data: detail, isLoading, isError, error, refetch } = useGetPanelStudentDetailQuery(applicationId, { skip: !validId });
  const { data: profile } = useGetUserProfileQuery();
  const facultyId = profile?.faculty_id ?? null;

  const application = detail?.application;
  const nextSchedule = detail?.schedules?.find((s) => s.status === 'confirmed') || detail?.schedules?.[0];

  return (
    <DashboardShell sidebar={<PanelSidebar />} notificationsHref="/panel/notifications" dashboardHref="/panel" maxWidth="max-w-6xl">
      <PanelBreadcrumbs
        items={[
          { label: 'Dashboard', href: '/panel' },
          { label: 'Assigned Students', href: '/panel/students' },
          { label: detail?.research.research_title || 'Student details' },
        ]}
      />
      <Link href="/panel/students" className="rk-link mb-4 inline-flex items-center gap-1.5 !text-xs">
        <ArrowLeft size={13} aria-hidden /> Back to assigned students
      </Link>

      {isLoading ? (
        <ActionSpinner label="Loading student details" />
      ) : isError || !detail || !application ? (
        <Notice
          tone="error"
          title="Student record could not be loaded."
          message={isError ? workflowErrorText(error) : 'This student record is not available to your account.'}
          onRetry={isError ? () => void refetch() : undefined}
        />
      ) : (
        <>
          <DashboardHeader
            eyebrow={`${detail.research.stage_label} · ${detail.research.department || 'No department'}`}
            title={detail.research.research_title || 'Untitled research'}
            subtitle={`${detail.student.name || detail.research.lead_researcher || 'Student'} · Your role: ${detail.my_role_label || detail.position_label || 'Assigned panelist'}`}
          >
            <StatusBadge status={detail.research.status} />
          </DashboardHeader>

          <div className="space-y-6">
            <Panel title="Student Overview" description="Lead student account for this research group." padded={false}>
              <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
                <Field label="Student name" value={detail.student.name} />
                <Field label="Student number" value={detail.student.student_number} />
                <Field label="Email" value={detail.student.email} />
                <Field label="Department" value={detail.student.department} />
                <Field label="Registration status" value={detail.student.registration_status?.replace(/_/g, ' ')} />
                <Field label="Registered" value={formatDateTime(detail.student.registered_at)} />
                <Field label="Your role" value={detail.my_role_label || detail.position_label} />
                <Field label="Next defense" value={nextSchedule ? `${nextSchedule.date} · ${nextSchedule.start_time}–${nextSchedule.end_time}` : ''} />
                <Field label="Venue" value={nextSchedule?.venue_or_link} />
              </div>
            </Panel>

            <Panel title="Research Information" description="Submitted defense application details for this stage." padded={false}>
              <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
                <Field label="Research title" value={detail.research.research_title} />
                <Field label="Lead researcher" value={detail.research.lead_researcher} />
                <Field label="Lead contact number" value={detail.research.lead_contactno} />
                <Field label="Defense stage" value={detail.research.stage_label} />
                <Field label="Application status" value={detail.research.status.replace(/_/g, ' ')} />
                <Field label="Attempt" value={detail.research.attempt} />
                <Field label="Submitted" value={formatDateTime(detail.research.submitted_at)} />
                <Field label="Approved" value={formatDateTime(detail.research.approved_at)} />
                <Field label="Defense date and time" value={detail.research.datetime_defense} />
                <Field label="Defense venue" value={detail.research.place_defense} />
                <Field label="Documenter" value={detail.research.documenter} />
                <Field label="Decision reason" value={detail.research.decision_reason} />
              </div>
            </Panel>

            <Panel title="Proponents" description="Research group members on this application." padded={false}>
              <div className="p-5 sm:p-6">
                {detail.proponents.length === 0 && detail.group_members.length === 0 ? (
                  <EmptyState title="No proponents listed" description="This application does not list proponent records." />
                ) : (
                  <ul className="divide-y divide-brandBorder/70 rounded-xl border border-brandBorder">
                    {detail.proponents.map((proponent, index) => (
                      <li key={`${proponent.name}-${index}`} className="flex flex-wrap items-center gap-2 px-4 py-3">
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-ink">{proponent.name || '—'}{proponent.is_lead ? ' · Lead' : ''}</span>
                          <span className="block text-xs text-mutedSlate">
                            {[proponent.email, proponent.student_number].filter(Boolean).join(' · ') || 'No contact details'}
                          </span>
                        </span>
                        {proponent.is_lead ? <StatusBadge status="approved" label="Lead" /> : null}
                      </li>
                    ))}
                    {detail.group_members.map((member) => (
                      <li key={member.user_id} className="flex flex-wrap items-center gap-2 px-4 py-3">
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-ink">{member.name}</span>
                          <span className="block text-xs text-mutedSlate">{member.email} · group account</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Panel>

            <Panel title="Defense History" description="Schedules and the recorded approval chain for this application." padded={false}>
              <div className="space-y-5 p-5 sm:p-6">
                {detail.schedules.length ? (
                  <ul className="space-y-2">
                    {detail.schedules.map((schedule) => (
                      <li key={schedule.schedule_id} className="flex flex-wrap items-center gap-2 rounded-lg border border-brandBorder bg-brandSurface/60 px-4 py-3 text-sm">
                        <StatusBadge status={schedule.status} label={schedule.scheduling_status_label} /> {schedule.approval_status_label}
                        <span className="font-semibold text-ink">{schedule.date} · {schedule.start_time}–{schedule.end_time}</span>
                        <span className="text-xs text-mutedSlate">{schedule.venue_or_link || 'Venue to be announced'} · attempt {schedule.attempt}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-mutedSlate">No defense schedule has been proposed for this application yet.</p>
                )}

                {application.approval_records?.length ? (
                  <div>
                    <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-mutedSlate">Approval chain records</h3>
                    <ul className="space-y-1.5 text-xs leading-5 text-mutedSlate">
                      {application.approval_records.map((record) => (
                        <li key={record.record_id}>
                          <span className="font-semibold text-ink">{record.actor_name || record.actor || '—'}</span>
                          {' '}· {record.action.replace(/_/g, ' ')} · attempt {record.attempt} · {formatDateTime(record.created_at)}
                          {record.has_signature ? ' · signature on file' : ''}
                          {record.comments ? ` · “${record.comments}”` : ''}
                        </li>
                      ))}
                    </ul>
                    <details className="mt-4 rounded-lg border border-brandBorder bg-white px-3.5 py-3">
                      <summary className="cursor-pointer text-xs font-bold text-brandNavy marker:text-brandGold">
                        Full approval timeline — Adviser → Panel → Department Head → Dean
                      </summary>
                      <div className="mt-3">
                        <ApprovalProgress application={application} />
                      </div>
                    </details>
                  </div>
                ) : null}
              </div>
            </Panel>

            <Panel title="Evaluation Records" description="Panel decisions recorded for this application, plus scoring and revision tools available to you." padded={false}>
              <div className="space-y-5 p-5 sm:p-6">
                {application.approvals?.length ? (
                  <ul className="divide-y divide-brandBorder/70 rounded-xl border border-brandBorder">
                    {application.approvals.map((approval) => (
                      <li key={approval.approval_id} className="flex flex-wrap items-center gap-2 px-4 py-3">
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-ink">{approval.panelist}</span>
                          <span className="block text-xs text-mutedSlate">
                            attempt {approval.attempt} · {formatDateTime(approval.decided_at)}
                            {approval.has_signature ? ' · signature attached' : ''}
                            {approval.reason ? ` · ${approval.reason}` : ''}
                            {approval.comments ? ` · “${approval.comments}”` : ''}
                          </span>
                        </span>
                        <StatusBadge status={approval.status} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-mutedSlate">No panel evaluation decisions have been recorded for this application yet.</p>
                )}
                <AcademicReviewTools applications={[application]} facultyId={facultyId} />
              </div>
            </Panel>

            <Panel title="Related Documents" description="Files attached to this application and its panel nomination." padded={false}>
              <div className="p-5 sm:p-6">
                {detail.documents.length === 0 ? (
                  <EmptyState title="No documents attached" description="Uploaded application and nomination files will be listed here." />
                ) : (
                  <ul className="divide-y divide-brandBorder/70 rounded-xl border border-brandBorder">
                    {detail.documents.map((document) => (
                      <li key={`${document.label}-${document.file_name}`} className="flex items-center gap-3 px-4 py-3">
                        <FileText size={16} aria-hidden className="shrink-0 text-brandNavy" />
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-ink">{document.label}</span>
                          <span className="block truncate text-xs text-mutedSlate">{document.file_name}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Panel>
          </div>
        </>
      )}
    </DashboardShell>
  );
}
