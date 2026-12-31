'use client';

import Link from 'next/link';
import { ArrowLeft, ArrowRight, Lock } from 'lucide-react';

import Sidebar from '@/components/common/Sidebar';
import { StatusBadge } from '@/components/common/Feedback';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Panel from '@/components/common/workflow/Panel';
import StageStepper, { type StageStep } from '@/components/common/workflow/StageStepper';
import Layout from '@/components/utils/Layout';
import { getRegistrationGate } from '@/components/common/workflow/registrationGate';
import {
  useGetWorkflowStatusQuery,
  useGetStudentRegistrationQuery,
} from '@/redux/features/authApiSlice';

export default function DefenseApplicationHub() {
  const { data: workflowStatus, isLoading } = useGetWorkflowStatusQuery(undefined, { pollingInterval: 30000 });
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
    statusLabel: s.status?.replace(/_/g, ' '),
  }));

  return (
    <Layout>
      <DashboardShell sidebar={<Sidebar />} notificationsHref="/user/notifications" dashboardHref="/user">
        <Link href="/user" className="rk-link mb-4 inline-flex items-center gap-1.5 !text-xs">
          <ArrowLeft size={13} aria-hidden /> Student dashboard
        </Link>
        <DashboardHeader
          eyebrow="Academic workflow"
          title="Defense Applications"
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

            <Panel title="Stages" padded={false} className="mb-6">
              <ol className="divide-y divide-brandBorder/70">
                {stages.map((stage, index) => {
                  const href = stage.key === 'manuscript'
                    ? '/user/submit-study'
                    : stage.key === 'panel_nomination'
                      ? `/user/panel-nomination${stage.nomination_id ? `?nomination_id=${stage.nomination_id}` : ''}`
                      : `/user/defense-application/${stage.key}`;
                  const lockedByRegistration = stage.key === 'panel_nomination' && !registrationGate.isApproved;
                  const stageAvailable = stage.available && !lockedByRegistration;
                  return (
                    <li key={stage.key} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 sm:px-6">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brandNavy-50 text-xs font-bold text-brandNavy">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-sans text-sm font-bold text-ink">{stage.label}</p>
                      </div>
                      {stage.status && stage.status !== 'not_started' && <StatusBadge status={stage.status} label={stage.status_label || undefined} />}
                      {stageAvailable ? (
                        <Link href={href} className="rk-btn-secondary rk-btn-sm">
                          Open stage <ArrowRight size={13} aria-hidden />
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
      </DashboardShell>
    </Layout>
  );
}
