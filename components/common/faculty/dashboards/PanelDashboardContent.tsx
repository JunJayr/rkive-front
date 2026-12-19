'use client';

import Link from 'next/link';
import { ArrowRight, CalendarDays, ClipboardCheck, ClipboardList, Users } from 'lucide-react';
import { EmptyState, Notice, StatusBadge } from '@/components/common/Feedback';
import { queues, useReviewCounts } from '@/components/common/panel/ReviewCounts';
import { defenseWeek, upcomingDefenses } from '@/components/common/workflow/schedule';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import Panel from '@/components/common/workflow/Panel';
import StatCard from '@/components/common/workflow/StatCard';
import { workflowErrorText } from '@/components/common/workflow/errors';
import { useGetPanelSchedulesQuery, useGetPanelStudentsQuery } from '@/redux/features/authApiSlice';

export function PanelDashboardContent() {
  const refresh = { pollingInterval: 30000, refetchOnMountOrArgChange: true };
  const counts = useReviewCounts();
  const { data: students } = useGetPanelStudentsQuery({ page_size: 1 }, refresh);
  const { currentData: schedules, isError: schedulesError, error: schedulesErr, refetch: refetchSchedules } =
    useGetPanelSchedulesQuery(defenseWeek(), refresh);
  const upcoming = upcomingDefenses(schedules ?? [])
    .sort((a, b) => `${a.date} ${a.start_time}`.localeCompare(`${b.date} ${b.start_time}`));
  const tasks = queues.filter(([key]) => counts?.[key]).map(([key, label]) => ({
    label, detail: `${counts?.[key]} pending`, href: `/panel/reviews?queue=${key}`,
    icon: key === 'registrations' ? Users : ClipboardCheck,
  }));
  const total = counts && Object.values(counts).reduce((sum, count) => sum + count, 0);

  return (
    <>
      <DashboardHeader
        eyebrow="Panel Workspace"
        title="Dashboard"
        subtitle="Your assigned students, upcoming defenses, and pending requests at a glance."
      />

      <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Panel overview statistics">
        <StatCard label="Pending Requests" value={total ?? '—'} icon={ClipboardCheck} tone="warning" detail="Requests requiring my action" href={tasks[0]?.href ?? '/panel/reviews'} />
        <StatCard label="Active Advisees" value={students?.stats.active_advisees ?? '—'} icon={Users} tone="navy" detail="Active groups I advise" href="/panel/students?role=adviser&status=active" />
        <StatCard label="Panel Assignments" value={students?.stats.panel_assignments ?? '—'} icon={ClipboardList} tone="navy" detail="Active groups where I am a panelist" href="/panel/students?role=panelist&status=active" />
        <StatCard label="Upcoming Defenses" value={schedules ? upcoming.length : '—'} icon={CalendarDays} tone="gold" detail="Scheduled within 7 days" href="/panel/schedules?range=week" />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Pending Actions" description="Requests requiring your attention." padded={false}>
          {total === 0 && <div className="p-5"><EmptyState title="No pending requests" /></div>}
          <ul className="divide-y divide-brandBorder/70">
            {tasks.map((task) => {
              const Icon = task.icon;
              return (
                <li key={task.label}>
                  <Link href={task.href} className="flex items-center gap-3 px-5 py-4 transition hover:bg-brandSurface/70 sm:px-6">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brandNavy-50 text-brandNavy">
                      <Icon size={17} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-ink">{task.label}</span>
                      <span className="block truncate text-xs text-mutedSlate">{task.detail}</span>
                    </span>
                    <ArrowRight size={15} aria-hidden className="shrink-0 text-brandNavy" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel
          title="Upcoming Defenses"
          description="Your scheduled defenses in the next 7 days."
          actions={<Link href="/panel/schedules" className="rk-link !text-xs">View schedules</Link>}
          padded={false}
        >
          {schedulesError ? (
            <div className="p-5">
              <Notice tone="error" title="Schedules could not be loaded." message={workflowErrorText(schedulesErr)} onRetry={() => void refetchSchedules()} />
            </div>
          ) : upcoming.length === 0 ? (
            <div className="p-5">
              <EmptyState title="No upcoming defenses" description="Confirmed defenses assigned to you will appear here." />
            </div>
          ) : (
            <ul className="divide-y divide-brandBorder/70">
              {upcoming.slice(0, 5).map((schedule) => (
                <li key={schedule.schedule_id} className="px-5 py-4 sm:px-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={schedule.status} label={schedule.scheduling_status_label} /> <span className="text-xs">{schedule.approval_status_label}</span>
                    <span className="text-xs font-medium text-mutedSlate">{schedule.stage_label}</span>
                  </div>
                  <Link href={`/panel/students/${schedule.application_id}`} className="mt-1.5 block text-sm font-bold text-brandNavy hover:underline">
                    {schedule.research_title || 'Untitled defense'}
                  </Link>
                  <p className="mt-0.5 text-xs text-mutedSlate">
                    {schedule.lead_researcher ? `Lead: ${schedule.lead_researcher} · ` : ''}
                    {schedule.date} · {schedule.start_time}–{schedule.end_time}
                    {schedule.venue_or_link ? ` · ${schedule.venue_or_link}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
