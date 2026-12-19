'use client';

import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { defenseWeek, upcomingDefenses } from '@/components/common/workflow/schedule';
import { Search } from 'lucide-react';

import PanelSidebar from '@/components/common/panel/Sidebar';
import PanelBreadcrumbs from '@/components/common/panel/PanelBreadcrumbs';
import { ActionSpinner, EmptyState, Notice, StatusBadge } from '@/components/common/Feedback';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Panel from '@/components/common/workflow/Panel';
import ScheduleCalendar from '@/components/common/workflow/ScheduleCalendar';
import { workflowErrorText } from '@/components/common/workflow/errors';
import { useGetPanelSchedulesQuery } from '@/redux/features/authApiSlice';

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'confirmed', label: 'Confirmed' },
];

export default function PanelSchedulesPage() {
  return <Suspense><ScheduleList /></Suspense>;
}

function ScheduleList() {
  const params = useSearchParams();
  const [week, setWeek] = useState(params.get('range') === 'week');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState(() => week ? defenseWeek().from : '');
  const [to, setTo] = useState(() => week ? defenseWeek().to : '');

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { currentData, isFetching, isError, error, refetch } = useGetPanelSchedulesQuery({
    ...(search ? { q: search } : {}),
    ...(status ? { status } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  }, { pollingInterval: 30000, refetchOnMountOrArgChange: true });

  const schedules = week ? upcomingDefenses(currentData ?? []) : currentData ?? [];
  const isLoading = !currentData && isFetching;
  const hasFilters = Boolean(search || status || from || to);
  const resetFilters = () => {
    setWeek(false);
    setSearchInput('');
    setSearch('');
    setStatus('');
    setFrom('');
    setTo('');
  };

  return (
    <DashboardShell sidebar={<PanelSidebar />} notificationsHref="/panel/notifications" dashboardHref="/panel/dashboard" maxWidth="max-w-6xl">
      <PanelBreadcrumbs items={[{ label: 'Dashboard', href: '/panel/dashboard' }, { label: 'Defense Schedules' }]} />
      <DashboardHeader
        eyebrow="Panel Workspace"
        title="Defense Schedules"
        subtitle="Approved defenses where you are assigned as adviser or panel member."
      />

      <Panel title="Filter schedules" description="Filter by date range, status, or research group. The calendar and list below share the same filtered results." padded={false} className="mb-6">
        <div className="grid gap-3 p-4 sm:p-5 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <label htmlFor="schedule-search" className="rk-label">Search</label>
            <div className="relative">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mutedSlate" aria-hidden />
              <input
                id="schedule-search"
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Research title, lead researcher, or department"
                className="rk-input !pl-9"
                aria-label="Search schedules"
              />
            </div>
          </div>
          <div>
            <label htmlFor="schedule-status" className="rk-label">Status</label>
            <select id="schedule-status" value={status} onChange={(event) => setStatus(event.target.value)} className="rk-input">
              {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="schedule-from" className="rk-label">From</label>
            <input id="schedule-from" type="date" value={from} onChange={(event) => { setWeek(false); setFrom(event.target.value); }} className="rk-input" />
          </div>
          <div>
            <label htmlFor="schedule-to" className="rk-label">To</label>
            <input id="schedule-to" type="date" value={to} onChange={(event) => { setWeek(false); setTo(event.target.value); }} className="rk-input" />
          </div>
          {hasFilters ? (
            <div className="flex items-end md:col-span-2 lg:col-span-5">
              <button type="button" onClick={resetFilters} className="rk-link !text-xs">Reset filters</button>
            </div>
          ) : null}
        </div>
      </Panel>

      {isLoading ? (
        <ActionSpinner label="Loading schedules" />
      ) : isError ? (
        <Notice tone="error" title="Schedules could not be loaded." message={workflowErrorText(error)} onRetry={() => void refetch()} />
      ) : (
        <div className="space-y-6">
          <ScheduleCalendar
            initialView={week ? 'agenda' : 'calendar'}
            schedules={schedules}
            title="Your assigned defenses"
            emptyText={hasFilters ? 'No schedules match these filters.' : 'Approved defenses assigned to you will appear here.'}
          />

          <Panel title="Schedule list" description={`${schedules.length} schedule(s) matching the current filters.`} padded={false}>
            <div className="p-4 sm:p-5">
              {schedules.length === 0 ? (
                <EmptyState
                  title={hasFilters ? 'No schedules match these filters' : 'No schedules yet'}
                  description={hasFilters ? 'Try a wider date range or clear the filters.' : 'Defenses assigned to you will be listed here once scheduled.'}
                  action={hasFilters ? <button type="button" onClick={resetFilters} className="rk-btn-secondary rk-btn-sm">Reset filters</button> : undefined}
                />
              ) : (
                <div className="hidden overflow-x-auto md:block">
                  <table className="rk-table min-w-[760px]">
                    <thead>
                      <tr>
                        <th scope="col">Date</th>
                        <th scope="col">Time</th>
                        <th scope="col">Research Title</th>
                        <th scope="col">Student Group</th>
                        <th scope="col">Defense Type</th>
                        <th scope="col">Venue</th>
                        <th scope="col">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {schedules.map((schedule) => (
                        <tr key={schedule.schedule_id}>
                          <td className="whitespace-nowrap text-sm font-semibold text-ink">{schedule.date}</td>
                          <td className="whitespace-nowrap text-sm text-ink">{schedule.start_time}–{schedule.end_time}</td>
                          <td>
                            <Link href={`/panel/students/${schedule.application_id}`} className="text-sm font-semibold text-brandNavy hover:underline">
                              {schedule.research_title || 'Untitled defense'}
                            </Link>
                          </td>
                          <td className="text-sm text-ink">{schedule.lead_researcher || schedule.group || '—'}</td>
                          <td className="text-sm text-ink">{schedule.stage_label}</td>
                          <td className="text-sm text-mutedSlate">{schedule.venue_or_link || '—'}</td>
                          <td><StatusBadge status={schedule.status} label={schedule.scheduling_status_label} /> <span className="text-xs">{schedule.approval_status_label}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {schedules.length ? (
                <ul className="space-y-3 md:hidden">
                  {schedules.map((schedule) => (
                    <li key={schedule.schedule_id} className="rounded-xl border border-brandBorder bg-white p-4">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-bold text-ink">{schedule.date} · {schedule.start_time}–{schedule.end_time}</p>
                        <StatusBadge status={schedule.status} label={schedule.scheduling_status_label} /> {schedule.approval_status_label}
                      </div>
                      <Link href={`/panel/students/${schedule.application_id}`} className="mt-1 block text-sm font-semibold text-brandNavy hover:underline">
                        {schedule.research_title || 'Untitled defense'}
                      </Link>
                      <p className="mt-0.5 text-xs text-mutedSlate">
                        {schedule.stage_label} · {schedule.lead_researcher || schedule.group || ''}
                        {schedule.venue_or_link ? ` · ${schedule.venue_or_link}` : ''}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </Panel>
        </div>
      )}
    </DashboardShell>
  );
}
