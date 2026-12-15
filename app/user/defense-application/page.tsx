'use client';

import Link from 'next/link';
import { ArrowLeft, ArrowRight, Lock } from 'lucide-react';

import Sidebar from '@/components/common/Sidebar';
import { StatusBadge } from '@/components/common/Feedback';
import NotificationsList from '@/components/common/workflow/NotificationsList';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Panel from '@/components/common/workflow/Panel';
import StageStepper, { type StageStep } from '@/components/common/workflow/StageStepper';
import Layout from '@/components/utils/Layout';
import { getRegistrationGate } from '@/components/common/workflow/registrationGate';
import {
  useGetWorkflowStatusQuery,
  useGetApplicationsQuery,
  useGetStudentRegistrationQuery,
  type WorkflowStage,
} from '@/redux/features/authApiSlice';

const STAGE_COPY: Record<string, { description: string; cta: string }> = {
  panel_nomination: {
    description: 'Nominate and submit your research adviser and panel. This must be approved first.',
    cta: 'Open panel nomination',
  },
  concept: {
    description: 'Prepare and generate your concept defense application details and document.',
    cta: 'Open concept defense',
  },
  proposal: {
    description: 'Submit your proposal defense application after concept approval in your workflow.',
    cta: 'Open proposal defense',
  },
  final: {
    description: 'Prepare your final defense application and related manuscript submission requirements.',
    cta: 'Open final defense',
  },
  manuscript: {
    description: 'Submit the approved manuscript to the institutional repository after final defense approval.',
    cta: 'Submit manuscript',
  },
};

export default function DefenseApplicationHub() {
  const { data: workflowStatus, isLoading } = useGetWorkflowStatusQuery();
  const { data: applications = [] } = useGetApplicationsQuery({ scope: 'mine' });
  const { data: registration } = useGetStudentRegistrationQuery();
  const registrationGate = getRegistrationGate(registration);

  const stages = workflowStatus?.stages ?? [];

  const stepperSteps: StageStep[] = stages.map((s) => ({
    key: s.key,
    label: s.label,
    state: (s.status === 'approved'
      ? 'done'
      : s.status === 'revision_required' || s.status === 'rejected'
        ? 'returned'
        : !s.available || (s.key === 'panel_nomination' && !registrationGate.isApproved)
          ? 'locked'
          : 'current') as StageStep['state'],
    statusLabel: s.status ? s.status.replace(/_/g, ' ') : 'Not started',
  }));

  return (
    <Layout>
      <DashboardShell sidebar={<Sidebar />} notificationsHref="/user#notifications" dashboardHref="/user" maxWidth="max-w-5xl">
        <Link href="/user" className="rk-link mb-4 inline-flex items-center gap-1.5 !text-xs">
          <ArrowLeft size={13} aria-hidden /> Student dashboard
        </Link>
        <DashboardHeader
          eyebrow="Academic workflow"
          title="Defense Applications"
          subtitle="Panel Nomination → Concept Defense → Proposal Defense → Final Defense → Manuscript. Each stage unlocks after the previous one is approved."
        />

        {isLoading ? (
          <div className="mb-6 space-y-3" role="status" aria-label="Loading defense applications">
            <div className="rk-skeleton h-24 w-full" />
            <div className="rk-skeleton h-24 w-full" />
            <div className="rk-skeleton h-24 w-full" />
          </div>
        ) : (
          <>
            <div className="mb-6 rounded-xl border border-brandBorder bg-white px-4 py-4 shadow-rk sm:px-6">
              <StageStepper steps={stepperSteps} ariaLabel="Defense workflow progress" />
            </div>

            <Panel title="Stages" description="Review decisions are recorded by the assigned Adviser and panel members." padded={false} className="mb-6">
              <ol className="divide-y divide-brandBorder/70">
                {stages.map((stage, index) => {
                  const copy = STAGE_COPY[stage.key] ?? { description: '', cta: 'Open' };
                  const app = applications.find((item) => item.application_id === stage.application_id);
                  const href = stage.key === 'manuscript'
                    ? '/user/submit-study'
                    : stage.key === 'panel_nomination'
                      ? `/user/panel-nomination${stage.nomination_id ? `?nomination_id=${stage.nomination_id}` : ''}`
                      : `/user/defense-application/${stage.key as WorkflowStage}`;
                  const lockedByRegistration = stage.key === 'panel_nomination' && !registrationGate.isApproved;
                  const stageAvailable = stage.available && !lockedByRegistration;
                  const lockedReason = lockedByRegistration
                    ? registrationGate.message
                    : stage.reason || app?.submit_blockers?.[0] || '';
                  return (
                    <li key={stage.key} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 sm:px-6">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brandNavy-50 text-xs font-bold text-brandNavy">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-sans text-sm font-bold text-ink">{stage.label}</p>
                        <p className="mt-0.5 text-xs leading-5 text-mutedSlate">{copy.description}</p>
                        {!stageAvailable && !!lockedReason && (
                          <p className="mt-1 text-xs font-medium text-[#7c4a08]">{lockedReason}</p>
                        )}
                      </div>
                      <StatusBadge status={stage.status || 'draft'} label={stage.status ? stage.status.replace(/_/g, ' ') : 'not started'} />
                      {stageAvailable ? (
                        <Link href={href} className="rk-btn-secondary rk-btn-sm">
                          {copy.cta} <ArrowRight size={13} aria-hidden />
                        </Link>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-mutedSlate">
                          <Lock size={12} aria-hidden /> Locked
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </Panel>
          </>
        )}

        <NotificationsList limit={5} />
      </DashboardShell>
    </Layout>
  );
}
