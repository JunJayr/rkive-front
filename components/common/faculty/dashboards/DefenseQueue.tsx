'use client';

import { ClipboardList } from 'lucide-react';
import { useState } from 'react';
import PeriodFilter from '../../workflow/PeriodFilter';
import { useGetApplicationsQuery, useGetApplicationQuery, useGetPublicDepartmentsQuery, type WorkflowApplication } from '@/redux/features/authApiSlice';
import { departmentsMatch } from '../../workflow/facultyGroups';
import { defenseOutcome, researchFields } from '../../workflow/reviewFilters';
import ReviewQueue from '../../workflow/ReviewQueue';
import { FacultyDefenseReview } from '../../workflow/ApprovalActions';
import { HeadReview } from './HeadReview';

const refresh = { pollingInterval: 30000, refetchOnMountOrArgChange: true };

function ApplicationReview({ app, dean, close }: { app: WorkflowApplication; dean: boolean; close: () => void }) {
  const { currentData, refetch, isError } = useGetApplicationQuery(app.application_id, refresh);
  const selected = currentData ?? app;
  return <>
    {dean ? <FacultyDefenseReview application={selected} role="dean" close={close} detailError={isError} />
      : <HeadReview selected={selected} close={close} refetchApps={refetch} detailError={isError} />}
  </>;
}

export default function DefenseQueue({ page, initialId, readyOnly }: {
  page: string; initialId: number | null; readyOnly: boolean;
}) {
  const dean = page !== 'applications';
  const [period, setPeriod] = useState('');
  const result = useGetApplicationsQuery({ scope: dean ? 'all' : 'department', period: period || undefined }, refresh);
  const { data: departments = [] } = useGetPublicDepartmentsQuery(undefined, { skip: !dean });
  const items = (result.currentData ?? []).map(app => {
    const fields = researchFields(app);
    const department = departments.find(d => departmentsMatch(app.department, d.name, departments))?.name ?? app.department;
    return {
      ...fields, app, department, id: String(app.application_id), status: app.status,
      date: app.submitted_at || app.created_at, stage: app.stage_label, role: app.stage_label,
      search: [fields.search, department, app.stage_label, app.status].join(' '),
      outcome: defenseOutcome(app, dean),
    };
  }).filter(item => !readyOnly || item.outcome === 'Needs Review');
  return <><div className="mb-3"><PeriodFilter value={period} change={setPeriod} /></div>
    <ReviewQueue key={period} title="Defense Applications" icon={<ClipboardList size={18} />}
    defense={dean ? 'dean' : 'department_head'}
    initialSelection={initialId ? String(initialId) : null}
    initialTab={page === 'all-applications' || initialId ? 'All Submissions' : 'Needs Review'}
    description={dean ? 'Review department recommendations and final decisions across the college.' : 'Review applications and recommend eligible defenses to the Dean.'}
    items={items} loading={result.isLoading} failed={result.isError} onRetry={result.refetch}>
    {({ app }, close) => <ApplicationReview key={`${app.application_id}:${app.attempt}`} app={app} dean={dean} close={close} />}
  </ReviewQueue></>;
}
