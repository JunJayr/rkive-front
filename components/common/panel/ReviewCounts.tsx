'use client';

import {
  useGetApplicationsQuery,
  useGetDepartmentPanelRegistrationsQuery, useGetPanelNominationsQuery,
  useGetPendingPanelQueueQuery, useGetReviewQueueCountsQuery,
} from '@/redux/features/authApiSlice';

export function useFacultyCounts(head: boolean, dean: boolean) {
  const options = { skip: !head, pollingInterval: 30000, refetchOnMountOrArgChange: true };
  const panels = useGetDepartmentPanelRegistrationsQuery(undefined, options);
  const newPanels = useGetPendingPanelQueueQuery(undefined, options);
  const nominations = useGetPanelNominationsQuery({ scope: 'department' }, options);
  const applications = useGetApplicationsQuery({ scope: 'department' }, options);
  const all = useGetApplicationsQuery({ scope: 'all' }, { ...options, skip: !dean });
  const sources = [...(head ? [panels, newPanels, nominations, applications] : []), ...(dean ? [all] : [])];
  const submitted = (row: { status: string }) => row.status === 'submitted';
  return {
    loading: sources.some(q => q.isLoading),
    failed: sources.some(q => q.isError),
    department: head ? applications.currentData : undefined,
    college: dean ? all.currentData : undefined,
    panels: panels.currentData?.filter(submitted).length,
    newPanels: newPanels.currentData?.filter(submitted).length,
    nominations: nominations.currentData?.filter(n => n.permissions?.can_review_as_head || n.status === 'replacement_required').length,
    applications: applications.currentData?.filter(a => a.permissions?.can_recommend).length,
    dean: all.currentData?.filter(a => a.permissions?.can_final_approve).length,
  };
}

export const academicQueues = [
  ['nominations', 'Panel Nominations'],
  ['concept', 'Concept Defense'], ['proposal', 'Proposal Defense'], ['final', 'Final Defense'],
] as const;
export const queues = [['registrations', 'Student Registrations'], ...academicQueues] as const;

export function useWorkspaceTasks(panel: boolean, head: boolean, dean: boolean) {
  const reviews = useGetReviewQueueCountsQuery(undefined, {
    skip: !panel, pollingInterval: 30000, refetchOnMountOrArgChange: true,
  });
  const counts = useFacultyCounts(head, dean);
  const personal = panel ? reviews.currentData : undefined;
  const tasks = [
    ...(panel ? queues.map(([key, title]) => ({
      title, role: 'Panel / Adviser', count: personal?.[key] ?? 0,
      href: key === 'registrations' ? '/faculty/registrations' : `/faculty/academic-requests?queue=${key}`,
    })) : []),
    ...(head ? [
      { title: 'New faculty applicants', count: counts.newPanels ?? 0, href: '/faculty/pending-panel-registrations' },
      { title: 'Faculty registrations', count: counts.panels ?? 0, href: '/faculty/panel-registrations' },
      { title: 'Panel nominations', count: counts.nominations ?? 0, href: '/faculty/approvals/nominations' },
      { title: 'Defense recommendations', count: counts.applications ?? 0, href: '/faculty/approvals?review=ready' },
    ].map(task => ({ ...task, role: 'Department Head' })) : []),
    ...(dean ? [{ title: 'Final approvals', role: 'Dean', count: counts.dean ?? 0, href: '/faculty/awaiting-dean?review=ready' }] : []),
  ].filter(task => task.count > 0);
  return {
    counts, personal, tasks, total: tasks.reduce((sum, task) => sum + task.count, 0),
    failed: counts.failed || (panel && reviews.isError),
    loading: counts.loading || (panel && reviews.isLoading),
  };
}

export function useReviewCounts(skip = false) {
  return useGetReviewQueueCountsQuery(undefined, {
    skip, pollingInterval: 30000, refetchOnMountOrArgChange: true,
  }).data;
}

export function OutstandingBadge({ count }: { count?: number }) {
  if (!count) return null;
  return <span className="ml-1 inline-flex min-w-5 justify-center rounded-full bg-brandGold px-1.5 py-0.5 text-xs font-bold text-brandNavy">
    {count}<span className="sr-only"> outstanding</span>
  </span>;
}
