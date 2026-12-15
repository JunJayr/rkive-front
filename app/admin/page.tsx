'use client';

import {
  BookOpen,
  CheckCircle2,
  FileText,
  Shield,
  Users,
} from 'lucide-react';

import Sidebar from '@/components/common/admin/Sidebar';
import { Notice, RouteSkeleton } from '@/components/common/Feedback';
import { RubricManagementCard } from '@/components/common/academic/AcademicWorkflowTools';
import NotificationsList from '@/components/common/workflow/NotificationsList';
import StatCard from '@/components/common/workflow/StatCard';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Panel from '@/components/common/workflow/Panel';
import {
  useGetDocumentCountQuery,
  useListUsersQuery,
} from '@/redux/features/authApiSlice';

export default function AdminDashboard() {
  const { data: documentCount, isLoading: loadingStats, isError: statsError, refetch: refetchStats } = useGetDocumentCountQuery();
  const { data: users = [], isLoading: loadingUsers } = useListUsersQuery();

  const overviewConfig = [
    { label: 'Total accounts', value: users.length, icon: Users, detail: 'Registered RKIVE users', tone: 'navy' as const },
    { label: 'Research groups', value: documentCount?.research_groups ?? 0, icon: Users, detail: 'Distinct research titles', tone: 'navy' as const },
    { label: 'Pending reviews', value: documentCount?.pending_reviews ?? 0, icon: FileText, detail: 'Awaiting decisions', tone: 'warning' as const },
    { label: 'Completed defenses', value: documentCount?.completed_defenses ?? 0, icon: CheckCircle2, detail: 'Final defense records', tone: 'success' as const },
    { label: 'Published manuscripts', value: documentCount?.published_manuscripts ?? 0, icon: BookOpen, detail: 'Approved in repository', tone: 'navy' as const },
  ];

  if (loadingStats || loadingUsers) {
    return (
      <DashboardShell sidebar={<Sidebar />} notificationsHref="/admin#notifications" dashboardHref="/admin">
        <RouteSkeleton label="Loading academic operations" />
      </DashboardShell>
    );
  }

  const stages = documentCount?.stages;
  const stageRows = stages
    ? [
        { label: 'Panel Nomination', value: (stages as Record<string, number>).panel_nomination ?? 0 },
        { label: 'Concept Defense', value: stages.concept ?? 0 },
        { label: 'Proposal Defense', value: stages.proposal ?? 0 },
        { label: 'Final Defense', value: stages.final_defense ?? 0 },
        { label: 'Manuscript', value: stages.manuscript ?? 0 },
      ]
    : [];

  return (
    <DashboardShell sidebar={<Sidebar />} notificationsHref="/admin#notifications" dashboardHref="/admin">
      <DashboardHeader
        eyebrow="Academic administration"
        title="Research Coordinator Dashboard"
        subtitle="Monitor academic progress, coordinate panels and schedules, manage ISO forms and repository metadata, and generate reports. Account creation and imports live in the dedicated Academic Operations workspace."
      >
        <span className="hidden h-11 w-11 items-center justify-center rounded-xl bg-brandNavy-50 text-brandNavy sm:inline-flex" aria-hidden="true">
          <Shield size={20} />
        </span>
      </DashboardHeader>

      {statsError ? (
        <div className="mb-6">
          <Notice
            tone="error"
            title="Some dashboard totals could not be loaded."
            message="Workflow records are unaffected. Retry to refresh the overview."
            onRetry={() => void refetchStats()}
          />
        </div>
      ) : null}

      <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5" aria-label="Academic operations overview">
        {overviewConfig.map((item) => (
          <StatCard
            key={item.label}
            label={item.label}
            value={Number(item.value).toLocaleString()}
            icon={item.icon}
            detail={item.detail}
            tone={item.tone}
          />
        ))}
      </section>

      <Panel
        title="Research progress by stage"
        description="Counts are calculated from RKIVE records and follow the linear workflow."
        className="mb-6"
      >
        {stageRows.length ? (
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
            {stageRows.map((stage) => {
              const max = Math.max(1, ...stageRows.map((row) => Number(row.value) || 0));
              const pct = Math.round(((Number(stage.value) || 0) / max) * 100);
              return (
                <div key={stage.label}>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="font-semibold text-ink">{stage.label}</span>
                    <span className="font-bold tabular-nums text-brandNavy">{stage.value}</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-brandBorder" role="img" aria-label={`${stage.label}: ${stage.value}`}>
                    <div className="h-full rounded-full bg-brandNavy transition-[width] duration-500" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-mutedSlate">Stage counts appear as applications move through the workflow.</p>
        )}
      </Panel>

      <Panel
        title="Scoring configuration"
        description="Publish the CITC rubric used by assigned panelists for defense scoring."
        className="mb-6"
      >
        <RubricManagementCard />
      </Panel>

      <section id="notifications">
        <NotificationsList limit={6} />
      </section>
    </DashboardShell>
  );
}
