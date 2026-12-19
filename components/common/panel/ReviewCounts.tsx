'use client';

import {
  useGetApplicationsQuery, useGetAssignedStudentRegistrationsQuery,
  useGetDepartmentPanelRegistrationsQuery, useGetPanelNominationsQuery,
  useGetPendingPanelQueueQuery, useGetPendingStudentQueueQuery, useGetReviewQueueCountsQuery,
} from '@/redux/features/authApiSlice';
import { panelReviewComplete } from '@/components/common/workflow/ApprovalActions';

export function useFacultyCounts(head: boolean, dean: boolean, panel: boolean) {
  const options = { skip: !head, pollingInterval: 30000, refetchOnMountOrArgChange: true };
  const { data: students } = useGetAssignedStudentRegistrationsQuery(undefined, options);
  const { data: applicants } = useGetPendingStudentQueueQuery(undefined, { ...options, skip: !head || !panel });
  const { data: panels } = useGetDepartmentPanelRegistrationsQuery(undefined, options);
  const { data: newPanels } = useGetPendingPanelQueueQuery(undefined, options);
  const { data: nominations } = useGetPanelNominationsQuery({ scope: 'department' }, options);
  const { data: applications } = useGetApplicationsQuery({ scope: 'department' }, options);
  const { data: all } = useGetApplicationsQuery({ scope: 'all' }, { ...options, skip: !dean });
  const submitted = (row: { status: string }) => row.status === 'submitted';
  return {
    students: (students?.filter(submitted).length ?? 0) + (panel ? applicants?.filter(submitted).length ?? 0 : 0),
    panels: panels?.filter(submitted).length,
    newPanels: newPanels?.filter(submitted).length,
    nominations: nominations?.filter(n => n.ready_for_department_head || n.status === 'replacement_required').length,
    applications: applications?.filter(a => a.status === 'panel_review' && panelReviewComplete(a)).length,
    schedules: applications?.filter(a => a.schedule?.status === 'proposed' ||
      (!a.schedule && ['pending', 'submitted'].includes(a.status))).length,
    dean: all?.filter(a => a.status === 'recommended').length,
  };
}

export function useReviewCounts() {
  return useGetReviewQueueCountsQuery(undefined, {
    pollingInterval: 30000, refetchOnMountOrArgChange: true,
  }).data;
}

export function OutstandingBadge({ count }: { count?: number }) {
  if (!count) return null;
  return <span className="ml-1 inline-flex min-w-5 justify-center rounded-full bg-brandGold px-1.5 py-0.5 text-xs font-bold text-brandNavy">
    {count}<span className="sr-only"> outstanding</span>
  </span>;
}
