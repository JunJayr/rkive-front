'use client';

import { useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { useGetApplicationsQuery, useGetApplicationQuery, useGetPanelNominationsQuery, useGetPublicDepartmentsQuery, type WorkflowApplication } from '@/redux/features/authApiSlice';
import { departmentsMatch } from '../../workflow/facultyGroups';
import { defenseOutcome, nominationOutcome, researchFields } from '../../workflow/reviewFilters';
import ReviewQueue from '../../workflow/ReviewQueue';
import { FacultyDefenseReview } from '../../workflow/ApprovalActions';
import { HeadReview } from './HeadReview';
import { academicQueues } from '../../panel/ReviewCounts';
import { DepartmentHeadNominationReviews } from '../../workflow/NominationReviews';
import QueueTabs from '../QueueTabs';

const refresh = { pollingInterval: 30000, refetchOnMountOrArgChange: true };

function ApplicationReview({ app, dean, close }: { app: WorkflowApplication; dean: boolean; close: () => void }) {
  const { currentData, refetch, isError } = useGetApplicationQuery(app.application_id, refresh);
  const selected = currentData ?? app;
  return <>
    {dean ? <FacultyDefenseReview application={selected} role="dean" close={close} detailError={isError} />
      : <HeadReview selected={selected} close={close} refetchApps={refetch} detailError={isError} />}
  </>;
}

const stages = academicQueues.filter(([key]) => key !== 'nominations');

function category(app: WorkflowApplication) {
  return stages.find(([key]) => key === app.stage)?.[0] ?? 'unassigned';
}

type QueueProps = {
  dean: boolean; nominations: boolean; initialId: number | null; queue: string | null; view: string | null;
};

export default function DefenseQueue(props: QueueProps) {
  const result = useGetApplicationsQuery({ scope: props.dean ? 'all' : 'department' }, refresh);
  if (result.isLoading && !props.nominations) return <div className="rk-skeleton h-48" role="status" aria-label="Loading applications" />;
  return <StageQueues {...props} apps={result.currentData ?? []} failed={result.isError} onRetry={result.refetch} />;
}

function StageQueues({ dean, nominations, initialId, queue, view, apps, failed, onRetry }: QueueProps & {
  apps: WorkflowApplication[]; failed: boolean; onRetry: () => void;
}) {
  const { data: departments = [] } = useGetPublicDepartmentsQuery(undefined, { skip: !dean });
  const { currentData: panels = [] } = useGetPanelNominationsQuery({ scope: 'department' }, { skip: dean });
  // Keep the selected stage stable when a decision or a background refresh changes the counts.
  const [active] = useState(() => {
    const target = apps.find(app => app.application_id === initialId);
    if (target) return category(target);
    if (queue) return queue;
    const first = apps.find(app => view === 'all' || defenseOutcome(app, dean) === (view === 'approved' ? 'Approved' : 'Needs Review'));
    return first ? category(first) : 'concept';
  });
  const base = dean ? '/faculty/awaiting-dean' : '/faculty/approvals';
  const categories: { key: string; label: string }[] = stages.map(([key, label]) => ({ key, label }));
  if (apps.some(app => category(app) === 'unassigned')) {
    categories.push({ key: 'unassigned', label: 'Unassigned' });
  }
  const stage = categories.find(({ key }) => key === active) ?? categories[0];
  const tabs = categories.map(({ key, label }) => ({
    key, label, href: `${base}?queue=${key}${view === 'all' || view === 'approved' ? `&view=${view}` : ''}`,
    count: apps.filter(app => category(app) === key && defenseOutcome(app, dean) === 'Needs Review').length,
  }));
  if (!dean) tabs.unshift({
    key: 'nominations', label: 'Panel Nominations', href: `${base}/nominations`,
    count: panels.filter(row => nominationOutcome(row, true) === 'Needs Review').length,
  });
  const items = apps.filter(app => category(app) === stage.key).map(app => {
    const fields = researchFields(app);
    const department = departments.find(d => departmentsMatch(app.department, d.name, departments))?.name ?? app.department;
    return {
      ...fields, app, department, id: String(app.application_id), status: app.status,
      date: app.submitted_at || app.created_at, stage: app.stage_label, role: app.stage_label,
      search: [fields.search, department, app.stage_label, app.status].join(' '),
      outcome: defenseOutcome(app, dean),
    };
  });
  return (
    <div className="space-y-5">
      <QueueTabs active={nominations ? 'nominations' : stage.key} categories={tabs} />
      {nominations ? <DepartmentHeadNominationReviews /> : (
        <ReviewQueue key={stage.key} title={stage.label} icon={<ClipboardList size={18} />}
          defense={dean ? 'dean' : 'department_head'}
          initialSelection={initialId ? String(initialId) : null}
          initialTab={view === 'all' || initialId ? 'All Submissions' : view === 'approved' ? 'Approved' : 'Needs Review'}
          description={dean ? 'Approve recommended defenses or return them for revision.' : 'Recommend eligible defenses to the dean or return them for revision.'}
          items={items} loading={false} failed={failed} onRetry={onRetry}>
          {({ app }, close) => <ApplicationReview key={`${app.application_id}:${app.attempt}`} app={app} dean={dean} close={close} />}
        </ReviewQueue>
      )}
    </div>
  );
}
