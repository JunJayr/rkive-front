'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { toast } from 'react-toastify';

import PanelSidebar from '@/components/common/panel/Sidebar';
import PanelBreadcrumbs from '@/components/common/panel/PanelBreadcrumbs';
import DecisionCard from '@/components/common/panel/DecisionCard';
import { AcademicReviewTools } from '@/components/common/academic/AcademicWorkflowTools';
import { ActionSpinner, Notice } from '@/components/common/Feedback';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Panel from '@/components/common/workflow/Panel';
import { workflowErrorText } from '@/components/common/workflow/errors';
import {
  useAttachSignatureMutation,
  useDecideApplicationMutation,
  useGetApplicationQuery,
  useGetPanelRegistrationQuery,
  useGetUserProfileQuery,
  type WorkflowApplication,
} from '@/redux/features/authApiSlice';

/** Dedicated evaluation page: the panel decision workflow for one defense
 * application, using the same backend rules as the former dashboard cards. */
export default function PanelEvaluationDetailPage() {
  const params = useParams();
  const applicationId = Number(params?.id);
  const validId = Number.isInteger(applicationId) && applicationId > 0;
  const { data: profile } = useGetUserProfileQuery();
  const facultyId = profile?.faculty_id ?? null;
  const { data: panelRegistration } = useGetPanelRegistrationQuery();
  const { data: application, isLoading, isError, error, refetch } = useGetApplicationQuery(applicationId, { skip: !validId });
  const [attachSignature] = useAttachSignatureMutation();
  const [decideApplication] = useDecideApplicationMutation();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const registrationApproved = panelRegistration?.eligible ?? panelRegistration?.status === 'approved';

  const onAttach = async (app: WorkflowApplication, signature: File | null) => {
    setBusyId(`signature-${app.application_id}`);
    setNotice(null);
    try {
      await attachSignature({ applicationID: app.application_id, signature: signature ?? undefined }).unwrap();
      setNotice({ type: 'ok', text: 'Signature attached to your approval record.' });
      await refetch();
    } catch (err) {
      setNotice({ type: 'err', text: workflowErrorText(err) });
    } finally {
      setBusyId(null);
    }
  };

  const onDecide = async (app: WorkflowApplication, decision: 'approve' | 'reject' | 'revision', reason: string, note: string, signature: File | null) => {
    setBusyId(`decision-${app.application_id}`);
    setNotice(null);
    try {
      await decideApplication({ applicationID: app.application_id, decision, reason, comments: note, signature: signature ?? undefined }).unwrap();
      setNotice({ type: 'ok', text: `Decision recorded: ${decision}.` });
      toast.success(`Decision recorded: ${decision}.`);
      await refetch();
    } catch (err) {
      setNotice({ type: 'err', text: workflowErrorText(err) });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <DashboardShell sidebar={<PanelSidebar />} notificationsHref="/panel/notifications" dashboardHref="/panel" maxWidth="max-w-6xl">
      <PanelBreadcrumbs
        items={[
          { label: 'Dashboard', href: '/panel' },
          { label: 'Evaluation and Results', href: '/panel/evaluations' },
          { label: application?.research_title || 'Evaluation' },
        ]}
      />
      <Link href="/panel/evaluations" className="rk-link mb-4 inline-flex items-center gap-1.5 !text-xs">
        <ArrowLeft size={13} aria-hidden /> Back to evaluations
      </Link>

      {isLoading ? (
        <ActionSpinner label="Loading evaluation" />
      ) : isError || !application ? (
        <Notice tone="error" title="Evaluation could not be loaded." message={workflowErrorText(error)} onRetry={() => void refetch()} />
      ) : (
        <>
          <DashboardHeader
            eyebrow={`${application.stage_label} · ${application.department || ''}`}
            title={application.research_title || 'Untitled research'}
            subtitle={`Lead researcher: ${application.lead_researcher || '—'} · attempt ${application.attempt}`}
          />

          {notice ? (
            <div className="mb-6">
              <Notice tone={notice.type === 'ok' ? 'success' : 'error'} title={notice.type === 'ok' ? 'Done' : 'Action needed'} message={notice.text} />
            </div>
          ) : null}

          <Panel title="Panel decision" description="Record your evaluation decision for this defense attempt." padded={false} className="mb-6">
            <ul className="divide-y divide-brandBorder/70">
              <DecisionCard
                application={application}
                facultyId={facultyId}
                busy={Boolean(busyId?.startsWith(`signature-${application.application_id}`) || busyId?.startsWith(`decision-${application.application_id}`))}
                canDecide={registrationApproved}
                hasRegisteredSignature={Boolean(panelRegistration?.has_signature)}
                onAttach={(app, file) => void onAttach(app, file)}
                onDecide={(app, decision, reason, note, signature) => void onDecide(app, decision, reason, note, signature)}
              />
            </ul>
          </Panel>

          <Panel
            title="Scoring and revision tools"
            description="Endorse (adviser), score with the published rubric, and verify addressed revisions for this application."
            padded={false}
          >
            <div className="p-5 sm:p-6">
              <AcademicReviewTools applications={[application]} facultyId={facultyId} />
            </div>
          </Panel>
        </>
      )}
    </DashboardShell>
  );
}
