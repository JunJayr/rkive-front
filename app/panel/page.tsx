'use client';

import Link from 'next/link';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  ListChecks,
  Users,
} from 'lucide-react';

import PanelSidebar from '@/components/common/panel/Sidebar';
import { ActionSpinner, EmptyState, Notice, StatusBadge } from '@/components/common/Feedback';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Panel from '@/components/common/workflow/Panel';
import StatCard from '@/components/common/workflow/StatCard';
import { formatDateTime, workflowErrorText } from '@/components/common/workflow/errors';
import {
  useGetNotificationsQuery,
  useGetPanelEvaluationsQuery,
  useGetPanelInvitationsQuery,
  useGetPanelSchedulesQuery,
  useGetPanelStudentsQuery,
  useGetPendingStudentQueueQuery,
} from '@/redux/features/authApiSlice';

/**
 * Panel workspace overview. Detailed work lives on dedicated routes:
 * assigned students, assignments (invitations), schedules, evaluations,
 * review queue, notifications, and account settings.
 */
export default function PanelDashboardPage() {
  const { data: studentsPage, isLoading: loadingStudents } = useGetPanelStudentsQuery({ page: 1, page_size: 1 });
  const { data: invitations = [] } = useGetPanelInvitationsQuery(undefined, { refetchOnMountOrArgChange: true, pollingInterval: 30000 });
  const { data: schedules = [], isError: schedulesError, error: schedulesErr, refetch: refetchSchedules } = useGetPanelSchedulesQuery();
  const { data: pendingEvals } = useGetPanelEvaluationsQuery({ tab: 'pending', page: 1, page_size: 1 });
  const { data: completedEvals } = useGetPanelEvaluationsQuery({ tab: 'completed', page: 1, page_size: 1 });
  const { data: pendingStudentRegs = [] } = useGetPendingStudentQueueQuery();
  const { data: notifications = [] } = useGetNotificationsQuery();

  const todayIso = new Date().toISOString().slice(0, 10);
  const upcoming = [...schedules]
    .filter((s) => s.date >= todayIso)
    .sort((a, b) => `${a.date} ${a.start_time}`.localeCompare(`${b.date} ${b.start_time}`));
  const nextUpcoming = upcoming[0];
  const pendingStudentCount = pendingStudentRegs.filter((r) => r.status === 'submitted').length;
  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const stats = studentsPage?.stats;

  const tasks = [
    {
      label: 'Pending evaluations',
      detail: pendingEvals ? `${pendingEvals.count} defense(s) awaiting your decision` : 'Defenses awaiting your panel decision',
      href: '/panel/evaluations',
      icon: ListChecks,
    },
    {
      label: 'Panel invitations',
      detail: `${invitations.length} invitation(s) awaiting your response`,
      href: '/panel/assignments',
      icon: ClipboardList,
    },
    {
      label: 'Student registration reviews',
      detail: pendingStudentCount ? `${pendingStudentCount} new student registration(s) assigned to you` : 'New student registrations assigned to you',
      href: '/panel/reviews',
      icon: ClipboardCheck,
    },
    {
      label: 'Next upcoming defense',
      detail: nextUpcoming
        ? `${nextUpcoming.research_title || 'Untitled defense'} · ${nextUpcoming.date} ${nextUpcoming.start_time}`
        : 'No upcoming defenses scheduled',
      href: '/panel/schedules',
      icon: CalendarDays,
    },
  ];

  return (
    <DashboardShell sidebar={<PanelSidebar />} notificationsHref="/panel/notifications" dashboardHref="/panel" maxWidth="max-w-6xl">
      <DashboardHeader
        eyebrow="Panel / Adviser workspace"
        title="Panel Dashboard"
        subtitle="Your assigned students, upcoming defenses, and pending reviews at a glance. Detailed work lives on its own pages."
      />

      <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5" aria-label="Panel overview statistics">
        <StatCard label="Assigned students" value={loadingStudents ? '…' : stats?.total_students ?? 0} icon={Users} tone="navy" detail="Students in your groups" href="/panel/students" />
        <StatCard label="Active research groups" value={loadingStudents ? '…' : stats?.active_research_groups ?? 0} icon={ClipboardList} tone="navy" detail="Advised or panel-assigned" href="/panel/students" />
        <StatCard label="Upcoming defenses" value={upcoming.length} icon={CalendarDays} tone="gold" detail="Scheduled defenses ahead" href="/panel/schedules" />
        <StatCard label="Pending evaluations" value={pendingEvals?.count ?? 0} icon={ListChecks} tone="warning" detail="Awaiting your decision" href="/panel/evaluations" />
        <StatCard label="Completed evaluations" value={completedEvals?.count ?? 0} icon={CheckCircle2} tone="success" detail="Decisions you have recorded" href="/panel/evaluations" />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel
          title="Pending tasks"
          description="Actions that need your attention, each on its dedicated page."
          actions={unreadCount ? <span className="rounded-md bg-brandSurface px-2 py-0.5 text-xs font-semibold text-mutedSlate ring-1 ring-brandBorder">{unreadCount} unread notification(s)</span> : undefined}
          padded={false}
        >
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
          title="Upcoming defenses"
          description="Your next scheduled defenses."
          actions={<Link href="/panel/schedules" className="rk-link !text-xs">View schedules</Link>}
          padded={false}
        >
          {schedulesError ? (
            <div className="p-5">
              <Notice tone="error" title="Schedules could not be loaded." message={workflowErrorText(schedulesErr)} onRetry={() => void refetchSchedules()} />
            </div>
          ) : upcoming.length === 0 ? (
            <div className="p-5">
              <EmptyState title="No upcoming defenses" description="Confirmed and proposed defenses assigned to you will appear here." />
            </div>
          ) : (
            <ul className="divide-y divide-brandBorder/70">
              {upcoming.slice(0, 5).map((schedule) => (
                <li key={schedule.schedule_id} className="px-5 py-4 sm:px-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={schedule.status} label={schedule.status === 'confirmed' ? 'Confirmed' : 'Proposed'} />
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

      <Panel
        title="Recent activity"
        description="Latest notifications relevant to your panel work."
        actions={<Link href="/panel/notifications" className="rk-link !text-xs">View all notifications</Link>}
        padded={false}
        className="mt-6"
      >
        {notifications.length === 0 ? (
          <div className="p-5">
            <EmptyState title="No notifications yet" description="Invitations, decisions, and schedule updates will appear here." />
          </div>
        ) : (
          <ul className="divide-y divide-brandBorder/70">
            {notifications.slice(0, 5).map((notification) => (
              <li key={notification.notification_id} className="flex items-start gap-3 px-5 py-4 sm:px-6">
                {!notification.is_read ? <span aria-hidden="true" className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brandGold" /> : <span aria-hidden="true" className="mt-1.5 h-2 w-2 shrink-0" />}
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-ink">{notification.title}</span>
                  {notification.message ? <span className="mt-0.5 line-clamp-2 block text-xs leading-5 text-mutedSlate">{notification.message}</span> : null}
                  <span className="mt-0.5 block text-[11px] text-mutedSlate/80">{formatDateTime(notification.created_at)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {loadingStudents ? (
        <div className="sr-only" aria-live="polite"><ActionSpinner label="Loading overview" /></div>
      ) : null}
    </DashboardShell>
  );
}
