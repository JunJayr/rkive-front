import type { PanelInvitation, PanelNomination, PersonalReview, WorkflowApplication } from '@/redux/features/authApiSlice';

export const tabs = ['Needs Review', 'Approved', 'Declined', 'All Submissions'] as const;
export type Tab = typeof tabs[number];
export type Outcome = Exclude<Tab, 'All Submissions'> | 'Waiting';
export type ReviewItem = {
  id: string;
  title: string;
  subtitle?: string;
  role?: string;
  token?: string;
  status?: string;
  stage?: string;
  outcome: Outcome;
  kind?: string;
  department: string;
  date?: string | null;
  search: string;
};

export function defenseOutcome(app: WorkflowApplication, dean: boolean): Outcome {
  if (dean ? app.permissions?.can_final_approve : app.permissions?.can_recommend) return 'Needs Review';
  if (dean ? app.status === 'approved' : app.dh_recommended_at || ['recommended', 'approved'].includes(app.status)) return 'Approved';
  if (['revision_required', 'rejected'].includes(app.status)) return 'Declined';
  return 'Waiting';
}

export function decisionOutcome(decision?: string): Outcome {
  if (decision === 'accepted' || decision === 'approved') return 'Approved';
  if (['rejected', 'revision_required', 'declined'].includes(decision ?? '')) return 'Declined';
  return 'Waiting';
}

export function nominationOutcome(row: PanelNomination, head: boolean): Outcome {
  if (['submitted', 'pending'].includes(row.status)) return head ? 'Waiting' : 'Needs Review';
  if (head && ['adviser_approved', 'panel_invited'].includes(row.status)) {
    return row.ready_for_department_head && row.permissions?.can_review_as_head !== false ? 'Needs Review' : 'Waiting';
  }
  if (row.status === 'replacement_required' && (head || !row.adviser_approved_at)) return 'Waiting';
  if (row.my_approval === false) return 'Waiting';
  if (!head && (row.adviser_approved_at || ['adviser_approved', 'panel_invited', 'approved'].includes(row.status))) return 'Approved';
  if (head && row.status === 'approved') return 'Approved';
  if (head !== Boolean(row.adviser_approved_at)) return 'Waiting';
  const latest = row.my_reviews?.[0];
  return latest && latest.decision === row.status && (!row.submitted_at || Date.parse(latest.date) >= Date.parse(row.submitted_at))
    ? decisionOutcome(latest.decision) : 'Waiting';
}

export function endorsementOutcome(app: {action?: string; attempt: number; my_reviews?: PersonalReview[]}): Outcome {
  if (app.action === 'adviser_endorse') return 'Needs Review';
  return decisionOutcome(app.my_reviews?.find(review => review.attempt === app.attempt)?.decision);
}

export function researchFields(row: {
  department: string; research_title: string; lead_researcher: string; adviser_name?: string;
  student_email?: string; proponents?: {name: string; email?: string}[]; submitted_at?: string | null;
}) {
  return {
    title: row.research_title || 'Untitled research', subtitle: row.lead_researcher,
    department: row.department, date: row.submitted_at,
    search: [row.research_title, row.lead_researcher, row.student_email, row.adviser_name,
      ...(row.proponents ?? []).flatMap(person => [person.name, person.email])].join(' '),
  };
}

export function invitationItem(invitation: PanelInvitation) {
  const outcome: Outcome = invitation.response === 'pending' && invitation.can_respond
    ? 'Needs Review' : decisionOutcome(invitation.response);
  return {
    ...researchFields(invitation.application), date: invitation.created_at, outcome,
    token: invitation.review_token, role: 'Panel',
    status: invitation.nomination_status || invitation.application.status,
    kind: 'invitation' as const, id: `invitation-${invitation.assignment_id}`, invitation,
  };
}

export function filterReviews<T extends ReviewItem>(items: T[], tab: Tab, search: string, department: string,
  newest: boolean, page: number, size: number) {
  const term = search.trim().toLowerCase();
  const matches = items.filter(item => (!department || item.department === department)
    && item.search.toLowerCase().includes(term));
  const counts = { 'Needs Review': 0, Approved: 0, Declined: 0, 'All Submissions': matches.length };
  for (const item of matches) if (item.outcome !== 'Waiting') counts[item.outcome]++;
  const sorted = matches.filter(item => tab === 'All Submissions' || item.outcome === tab)
    .sort((a, b) => {
      const x = Date.parse(a.date ?? ''), y = Date.parse(b.date ?? '');
      if (isNaN(x) || isNaN(y)) return Number(isNaN(x)) - Number(isNaN(y));
      return newest ? y - x : x - y;
    });
  const pages = Math.max(1, Math.ceil(sorted.length / size));
  const current = Math.min(page, pages);
  return { counts, pages, current, rows: sorted.slice((current - 1) * size, current * size) };
}
