'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Search, SlidersHorizontal } from 'lucide-react';
import PanelSidebar from '@/components/common/panel/Sidebar';
import { ActionSpinner, Notice } from '@/components/common/Feedback';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import ScheduleCalendar from '@/components/common/workflow/ScheduleCalendar';
import { defenseWeek, upcomingDefenses } from '@/components/common/workflow/schedule';
import { workflowErrorText } from '@/components/common/workflow/errors';
import { useGetPanelSchedulesQuery } from '@/redux/features/authApiSlice';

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
  const [expanded, setExpanded] = useState(week);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const invalid = Boolean(from && to && from > to);
  const { currentData, isFetching, isError, error, refetch } = useGetPanelSchedulesQuery({
    ...(search ? { q: search } : {}),
    ...(status ? { status } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  }, { skip: invalid, pollingInterval: 30000, refetchOnMountOrArgChange: true });

  const schedules = week ? upcomingDefenses(currentData ?? []) : currentData ?? [];
  const hasFilters = Boolean(searchInput || status || from || to);
  const resetFilters = () => {
    setWeek(false);
    setSearchInput('');
    setSearch('');
    setStatus('');
    setFrom('');
    setTo('');
    setExpanded(false);
  };

  return (
    <DashboardShell sidebar={<PanelSidebar />} notificationsHref="/panel/notifications" dashboardHref="/panel/dashboard" maxWidth="max-w-6xl">
      <DashboardHeader eyebrow="Panel Workspace" title="Defense Schedules"
        subtitle="Your approved defenses as an adviser or panel member." />

      <section aria-label="Find a defense" className="rk-card mb-5 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-0 flex-[1_1_16rem]">
            <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mutedSlate" aria-hidden />
            <input type="search" value={searchInput} onChange={e => setSearchInput(e.target.value)}
              placeholder="Search by title, lead researcher or department" className="rk-input !pl-10" aria-label="Search schedules" />
          </div>
          <button type="button" className="rk-btn-secondary" aria-expanded={expanded} aria-controls="schedule-filters"
            onClick={() => setExpanded(!expanded)}>
            <SlidersHorizontal size={16} aria-hidden /> Filters{week ? ' · Next 7 days' : (status || from || to) ? ' · Applied' : ''}
          </button>
          {hasFilters && <button type="button" onClick={resetFilters} className="rk-link">Clear filters</button>}
        </div>
        <div id="schedule-filters" hidden={!expanded}>
          <div className="mt-4 grid gap-3 border-t border-brandBorder pt-4 sm:grid-cols-3">
            <label><span className="rk-label">From</span>
              <input type="date" value={from} onChange={e => { setWeek(false); setFrom(e.target.value); }} className="rk-input" />
            </label>
            <label><span className="rk-label">To</span>
              <input type="date" value={to} onChange={e => { setWeek(false); setTo(e.target.value); }} className="rk-input" />
            </label>
            <label><span className="rk-label">Schedule status</span>
              <select value={status} onChange={e => setStatus(e.target.value)} className="rk-input">
                <option value="">All statuses</option>
                <option value="confirmed">Confirmed</option>
              </select>
            </label>
          </div>
        </div>
      </section>
      {invalid ? <Notice tone="error" title="Choose an end date on or after the start date." />
        : !currentData && isFetching ? <ActionSpinner label="Loading schedules" />
        : isError ? <Notice tone="error" title="Schedules could not be loaded." message={workflowErrorText(error)} onRetry={() => void refetch()} />
        : <ScheduleCalendar key={JSON.stringify([search, status, from, to, week])} groupLinks
            schedules={schedules} initialRange={search || from || to || status ? 'all' : 'upcoming'}
            title={week ? 'Next 7 days' : 'Your defenses'}
            emptyText={hasFilters ? 'No defenses match your filters. Try clearing the filters.' : 'Approved defenses assigned to you will appear here.'} />}
    </DashboardShell>
  );
}
