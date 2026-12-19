'use client';

import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  CalendarDays,
  ClipboardList,
  Clock,
  GraduationCap,
  Lock,
  Route,
  Search,
  Upload,
} from 'lucide-react';

import Sidebar from '@/components/common/Sidebar';
import { EmptyState, StatusBadge } from '@/components/common/Feedback';
import StatCard from '@/components/common/workflow/StatCard';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Panel from '@/components/common/workflow/Panel';
import StageStepper, { type StageStep } from '@/components/common/workflow/StageStepper';
import Layout from '@/components/utils/Layout';
import { getRegistrationGate } from '@/components/common/workflow/registrationGate';
import {
  useGetApplicationsQuery,
  useGetStudentRegistrationQuery,
  useGetWorkflowStatusQuery,
  useRetrieveUserQuery,
  useSearchManuscriptsQuery,
} from '@/redux/features/authApiSlice';

function workflowHref(stage: { key: string; nomination_id?: number | null }): string {
  if (stage.key === 'manuscript') return '/user/submit-study';
  if (stage.key === 'panel_nomination') {
    return `/user/panel-nomination${stage.nomination_id ? `?nomination_id=${stage.nomination_id}` : ''}`;
  }
  return `/user/defense-application/${stage.key}`;
}

const quickActions = [
  { title: 'Browse Research', description: 'Search approved manuscripts in the repository.', href: '/user/search', icon: Search },
  { title: 'My Collection', description: 'Manuscripts you have saved for quick access.', href: '/user/bookmarks', icon: Bookmark },
  { title: 'Submit Manuscript', description: 'Upload your manuscript for review.', href: '/user/submit-study', icon: Upload },
  { title: 'Defense Workflow', description: 'Nomination, concept, proposal and final defense.', href: '/user/defense-application', icon: ClipboardList },
];

export default function UserDashboardPage() {
  const { data, isLoading } = useSearchManuscriptsQuery({ sort: 'newest' } as any);
  const { data: workflowStatus, isLoading: workflowLoading } = useGetWorkflowStatusQuery(undefined, { pollingInterval: 30000 });
  const { data: me } = useRetrieveUserQuery();
  const { data: registration } = useGetStudentRegistrationQuery();
  const { data: myApplications = [] } = useGetApplicationsQuery({ scope: 'mine' }, { pollingInterval: 30000, refetchOnMountOrArgChange: true });

  const recent = (Array.isArray(data) ? data : (data as any)?.results ?? []).slice(0, 5);
  const stages = workflowStatus?.stages ?? [];
  const approvedStages = stages.filter((s) => s.status === 'approved').length;
  const nextStage = stages.find((s) => s.available && s.status !== 'approved');
  const firstIncomplete = stages.find((s) => s.status !== 'approved');
  const schedules = myApplications
    .flatMap((a) => (a.schedule?.published ? [{ ...a.schedule, _title: a.research_title }] : []))
    .sort((a, b) => `${a.date} ${a.start_time}`.localeCompare(`${b.date} ${b.start_time}`));
  const nextSchedule = schedules[0];
  const registrationGate = getRegistrationGate(registration);
  const registrationLabel = registrationGate.label;
  const registrationApproved = registrationGate.isApproved;

  const stepperSteps: StageStep[] = [
    {
      key: 'registration',
      label: 'Registration',
      state: registrationApproved
        ? 'done'
        : registration?.status === 'submitted'
          ? 'current'
          : registration?.status === 'revision_required' || registration?.status === 'rejected'
            ? 'returned'
            : 'upcoming',
      statusLabel: registration ? registrationLabel : 'Not submitted',
    },
    ...stages.map((s) => ({
      key: s.key,
      label: s.label,
      state: (s.status === 'approved'
        ? 'done'
        : s.status === 'revision_required' || s.status === 'rejected'
          ? 'returned'
          : !s.available || (s.key === 'panel_nomination' && !registrationApproved)
            ? 'locked'
            : 'current') as StageStep['state'],
      statusLabel: s.status ? s.status.replace(/_/g, ' ') : 'Not started',
    })),
  ];

  // The student's single most useful next action, derived from real API state.
  const nextAction = (() => {
    if (!registrationApproved) {
      if (registrationGate.state === 'rejected') {
        return {
          title: 'Academic registration was rejected',
          detail: registrationGate.message + (registrationGate.reason ? ` Adviser reason: ${registrationGate.reason}` : ''),
          href: '/user/academic-registration',
          cta: 'Review registration',
        };
      }
      if (registration?.status === 'submitted') {
        return {
          title: 'Academic registration is under review',
          detail: registrationGate.message,
          href: '/user/academic-registration',
          cta: 'View registration',
        };
      }
      return {
        title: 'Complete your academic registration',
        detail: 'Choose your department and proponents, then submit for adviser-level approval to unlock the research workflow.',
        href: '/user/academic-registration',
        cta: 'Start registration',
      };
    }
    if (nextStage) {
      return {
        title: `Next step: ${nextStage.label}`,
        detail: nextStage.reason || 'This stage is now available.',
        href: workflowHref(nextStage),
        cta: 'Open stage',
      };
    }
    if (firstIncomplete && !firstIncomplete.available) {
      return {
        title: firstIncomplete.label,
        detail: firstIncomplete.reason || 'Complete the previous stage to unlock this step.',
        href: workflowHref(firstIncomplete),
        cta: 'View stage',
      };
    }
    if (nextSchedule) {
      return {
        title: 'Your next defense is scheduled',
        detail: `${nextSchedule._title || 'Defense'} · ${nextSchedule.date} · ${nextSchedule.start_time}–${nextSchedule.end_time}`,
        href: '/user/schedule',
        cta: 'View schedule',
      };
    }
    return {
      title: 'Workflow complete',
      detail: 'All recorded stages are approved. Browse the repository or review your collection.',
      href: '/user/search',
      cta: 'Browse research',
    };
  })();

  return (
    <Layout>
      <DashboardShell sidebar={<Sidebar />} notificationsHref="/user/notifications" dashboardHref="/user" maxWidth="max-w-6xl">
        <DashboardHeader
          eyebrow="Student workspace"
          title={`Welcome back${me?.first_name ? `, ${me.first_name}` : ''}`}
          subtitle={
            registration?.department
              ? `${registration.department} · Track your registration, manuscript and defense workflow in one place.`
              : 'Track your registration, manuscript and defense workflow in one place.'
          }
        >
          <Link href="/user/search" className="rk-btn-secondary">
            <Search size={16} aria-hidden /> Browse Research
          </Link>
          <Link href="/user/submit-study" className="rk-btn-primary">
            <Upload size={16} aria-hidden /> Submit Manuscript
          </Link>
        </DashboardHeader>

        {/* Next actionable step */}
        <section
          aria-label="Your next step"
          className="mb-6 flex flex-col gap-4 rounded-xl border border-brandBorder border-l-4 border-l-brandGold bg-white px-5 py-4 shadow-rk sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8a6d1f]">Next step</p>
            <h2 className="mt-1 font-sans text-base font-bold text-ink">{nextAction.title}</h2>
            <p className="mt-0.5 max-w-2xl text-sm leading-6 text-mutedSlate">{nextAction.detail}</p>
          </div>
          <Link href={nextAction.href} className="rk-btn-primary shrink-0 self-start sm:self-center">
            {nextAction.cta} <ArrowRight size={16} aria-hidden />
          </Link>
        </section>

        <section className="mb-6 grid gap-4 sm:grid-cols-3" aria-label="Your progress at a glance">
          <StatCard
            label="Academic Registration"
            value={<span className="capitalize">{registrationLabel}</span>}
            icon={GraduationCap}
            tone={registrationApproved ? 'success' : 'navy'}
            detail={registration?.department || 'Complete registration to unlock the workflow'}
            href="/user/academic-registration"
          />
          <StatCard
            label="Workflow stages approved"
            value={stages.length ? `${approvedStages} / ${stages.length}` : approvedStages}
            icon={Route}
            tone="navy"
            detail={nextStage ? `Next: ${nextStage.label}` : 'All stages complete'}
            href="/user/defense-application"
          />
          <StatCard
            label="Upcoming defenses"
            value={schedules.length}
            icon={CalendarDays}
            tone="gold"
            detail={nextSchedule ? `${nextSchedule.date} · ${nextSchedule.start_time}–${nextSchedule.end_time}` : 'No schedules yet'}
            href="/user/schedule"
          />
        </section>

        {/* Workflow */}
        <Panel
          title="Your defense workflow"
          description="Stages unlock in order after the previous stage is approved."
          actions={
            <Link href="/user/defense-application" className="rk-link !text-xs">
              Open all applications
            </Link>
          }
          className="mb-6"
        >
          {workflowLoading ? (
            <div className="space-y-3" role="status" aria-label="Loading workflow">
              <div className="rk-skeleton h-16 w-full" />
              <div className="rk-skeleton h-10 w-full" />
              <div className="rk-skeleton h-10 w-full" />
            </div>
          ) : (
            <>
              <div className="mb-5 rounded-xl border border-brandBorder bg-brandSurface/60 px-4 py-4 sm:px-6">
                <StageStepper steps={stepperSteps} ariaLabel="Research workflow progress" />
              </div>
              <ol className="divide-y divide-brandBorder/70">
                {stages.map((stage, index) => {
                  const lockedByRegistration = stage.key === 'panel_nomination' && !registrationApproved;
                  const stageAvailable = stage.available && !lockedByRegistration;
                  return (
                  <li key={stage.key} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-brandNavy-50 text-xs font-bold text-brandNavy">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-ink">{stage.label}</p>
                      {!stageAvailable && (lockedByRegistration || !!stage.reason) && (
                        <p className="mt-0.5 text-xs text-[#7c4a08]">{lockedByRegistration ? registrationGate.message : stage.reason}</p>
                      )}
                    </div>
                    <StatusBadge status={stage.status || 'draft'} label={stage.status_label || (stage.status ? stage.status.replace(/_/g, ' ') : 'not started')} />
                    {stageAvailable ? (
                      <Link href={workflowHref(stage)} className="rk-link inline-flex items-center gap-1 !text-xs">
                        Open stage <ArrowUpRight size={13} aria-hidden />
                      </Link>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-mutedSlate">
                        <Lock size={12} aria-hidden /> Locked
                      </span>
                    )}
                  </li>
                  );
                })}
              </ol>
            </>
          )}
        </Panel>

        <div className="mb-6 grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]">
          <Panel
            padded={false}
            title="Recently added research"
            description="Approved manuscripts from the repository"
            actions={
              <Link href="/user/search?sort=newest" className="rk-link !text-xs">
                View all
              </Link>
            }
          >
            {isLoading ? (
              <div className="space-y-3 px-5 py-5 sm:px-6" role="status" aria-label="Loading research">
                <div className="rk-skeleton h-10 w-full" />
                <div className="rk-skeleton h-10 w-full" />
                <div className="rk-skeleton h-10 w-3/4" />
              </div>
            ) : recent.length === 0 ? (
              <div className="px-5 py-5 sm:px-6">
                <EmptyState
                  title="No approved manuscripts yet"
                  description="Published research will appear here once approved."
                  action={<Link href="/user/search" className="rk-btn-secondary rk-btn-sm">Open repository</Link>}
                />
              </div>
            ) : (
              <ul className="divide-y divide-brandBorder/70">
                {recent.map((m: any) => (
                  <li key={m.manuscriptID}>
                    <Link href={`/user/repository/${m.manuscriptID}`} className="group block px-5 py-3.5 transition hover:bg-brandSurface/70 sm:px-6">
                      <p className="line-clamp-1 text-sm font-bold text-ink group-hover:text-brandNavy">{m.title || 'Untitled Manuscript'}</p>
                      <p className="mt-0.5 line-clamp-1 text-xs text-mutedSlate">
                        {(m.authors ?? []).join(', ') || 'Unknown author'}{m.year_completed ? ` · ${m.year_completed}` : ''}
                        {(m.department || m.program) ? ` · ${[m.department, m.program].filter(Boolean).join(' · ')}` : ''}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <div className="space-y-6">
            <Panel
              title="Upcoming defenses"
              actions={
                <Link href="/user/schedule" className="rk-link !text-xs">
                  Calendar
                </Link>
              }
            >
              {schedules.length === 0 ? (
                <p className="text-sm leading-6 text-mutedSlate">
                  No defense schedules yet. Once a defense is scheduled for your group, it will appear here.
                </p>
              ) : (
                <ul className="space-y-3">
                  {schedules.slice(0, 3).map((s) => (
                    <li key={s.schedule_id} className="rounded-lg border border-brandBorder bg-brandSurface/60 px-3.5 py-3">
                      <p className="line-clamp-2 text-[13px] font-bold text-ink">{s._title || 'Defense'}</p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-mutedSlate">
                        <Clock size={12} aria-hidden /> {s.date} · {s.start_time}–{s.end_time}
                      </p>
                      {s.venue_or_link ? <p className="mt-0.5 text-xs text-mutedSlate">{s.venue_or_link}</p> : null}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </div>

        {/* Quick actions */}
        <Panel title="Quick actions" padded={false} className="mb-6">
          <ul className="grid sm:grid-cols-2 xl:grid-cols-4">
            {quickActions.map((action, idx) => {
              const Icon = action.icon;
              return (
                <li key={action.href} className={idx > 0 ? 'border-t border-brandBorder/70 sm:border-t-0 sm:border-l xl:[&:nth-child(3)]:border-l' : ''}>
                  <Link href={action.href} className="group flex items-start gap-3 px-5 py-4 transition hover:bg-brandSurface/70">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brandNavy-50 text-brandNavy transition group-hover:bg-brandNavy group-hover:text-white">
                      <Icon size={17} aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-1 text-sm font-bold text-ink group-hover:text-brandNavy">
                        {action.title}
                        <ArrowUpRight size={13} className="text-mutedSlate transition group-hover:text-brandNavy" aria-hidden />
                      </span>
                      <span className="mt-0.5 block text-xs leading-5 text-mutedSlate">{action.description}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Panel>
      </DashboardShell>
    </Layout>
  );
}
