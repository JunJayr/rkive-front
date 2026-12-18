import type { PanelNomination } from '@/redux/features/authApiSlice';

export const stages = ['Submission', 'Adviser endorsement', 'Panel acceptance', 'Department Head approval'];

export function completedSteps(row: PanelNomination | null) {
  if (!row || ['draft', 'rejected', 'revision_required'].includes(row.status)) return 0;
  if (row.status === 'approved') return stages.length;
  if (row.status === 'submitted' || row.status === 'pending') return 1;
  if (row.status === 'replacement_required') return 2;
  return row.ready_for_department_head ? 3 : 2;
}

export function submissionEvents(row: PanelNomination) {
  const events = (row.submission_history ?? []).map(item => ({
    time: item.decided_at,
    attempt: item.attempt,
    title: `${item.role.replaceAll('_', ' ')} · ${item.decision.replaceAll('_', ' ')}`,
    detail: [item.reviewer, item.comments, item.has_signature && 'Signed'].filter(Boolean).join(' · '),
  }));
  function add(time: string | null | undefined, title: string, detail?: string | null) {
    if (time) events.push({ time, attempt: row.attempt, title, detail: detail || '' });
  }
  add(row.submitted_at, 'Nomination submitted');
  add(row.adviser_approved_at, 'Adviser endorsed', row.adviser_approved_by);
  for (const member of row.panel_invitations ?? []) {
    add(member.responded_at, `${member.position_label} · ${member.response}`, member.name);
  }
  add(row.department_head_approved_at || row.approved_at, 'Department Head approved', row.department_head_approved_by);
  for (const review of row.reviews ?? []) {
    events.push({
      time: review.reviewed_at || '',
      attempt: row.attempt,
      title: `${review.reviewer || 'Reviewer'} · ${(review.status || 'pending').replaceAll('_', ' ')}`,
      detail: review.comments,
    });
  }
  return events.sort((a, b) => {
    if (!a.time || !b.time) return Number(!a.time) - Number(!b.time);
    return Date.parse(a.time) - Date.parse(b.time);
  });
}
