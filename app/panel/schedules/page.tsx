'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import PanelSidebar from '@/components/common/panel/Sidebar';
import { ActionSpinner, Notice } from '@/components/common/Feedback';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import FilterToggle from '@/components/common/workflow/FilterToggle';
import ScheduleCalendar from '@/components/common/workflow/ScheduleCalendar';
import { upcomingDefenses } from '@/components/common/workflow/schedule';
import { workflowErrorText } from '@/components/common/workflow/errors';
import { useGetPanelSchedulesQuery } from '@/redux/features/authApiSlice';

export default function PanelSchedulesPage() {
  return <Suspense><ScheduleList /></Suspense>;
}

function ScheduleList() {
  const router = useRouter();
  const week = useSearchParams().get('range') === 'week';
  const [department, setDepartment] = useState('');
  const [stage, setStage] = useState('');
  const [expanded, setExpanded] = useState(false);
  const { data = [], isLoading, isError, error, refetch } = useGetPanelSchedulesQuery(undefined,
    { pollingInterval: 30000, refetchOnMountOrArgChange: true });
  const available = week ? upcomingDefenses(data) : data;
  const departments = Array.from(new Set(available.map(s => s.department?.trim()).filter((d): d is string => !!d))).sort();
  const schedules = available.filter(s => (!department || s.department?.trim() === department) && (!stage || s.stage === stage));
  const count = [department, stage].filter(Boolean).length;
  const reset = () => { setDepartment(''); setStage(''); };

  return (
    <DashboardShell sidebar={<PanelSidebar />} notificationsHref="/panel/notifications" dashboardHref="/panel/dashboard" maxWidth="max-w-6xl">
      <DashboardHeader title="Defense Schedules">
        {week && <button type="button" className="rk-link" onClick={() => router.replace('/panel/schedules')}>View all dates</button>}
        {count > 0 && <button type="button" className="rk-link" onClick={reset}>Clear filters</button>}
        <FilterToggle expanded={expanded} toggle={() => setExpanded(!expanded)} controls="schedule-filters" count={count} />
      </DashboardHeader>
      <div id="schedule-filters" hidden={!expanded}>
        <div className="rk-card mb-5 grid gap-4 p-4 sm:grid-cols-2">
          <label><span className="rk-label">Department</span>
            <select value={department} onChange={e => setDepartment(e.target.value)} className="rk-input">
              <option value="">All departments</option>
              {department && !departments.includes(department) && <option>{department}</option>}
              {departments.map(d => <option key={d}>{d}</option>)}
            </select>
          </label>
          <label><span className="rk-label">Defense type</span>
            <select value={stage} onChange={e => setStage(e.target.value)} className="rk-input">
              <option value="">All defense types</option>
              <option value="concept">Concept Defense</option>
              <option value="proposal">Proposal Defense</option>
              <option value="final">Final Defense</option>
            </select>
          </label>
        </div>
      </div>
      {isLoading ? <ActionSpinner label="Loading schedules" />
        : isError ? <Notice tone="error" title="Schedules could not be loaded." message={workflowErrorText(error)} onRetry={() => void refetch()} />
        : <ScheduleCalendar key={String(week)} groupLinks schedules={schedules} initialRange="upcoming"
            title={week ? 'Next 7 days' : 'Your defenses'}
            emptyText={count ? 'No defenses match your filters. Try clearing the filters.' : week ? 'No defenses in the next 7 days.' : 'Approved defenses assigned to you will appear here.'} />}
    </DashboardShell>
  );
}
