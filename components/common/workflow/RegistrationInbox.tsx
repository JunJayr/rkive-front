'use client';

import { UserCheck } from 'lucide-react';
import type { PendingRegistrationRecord, RegistrationDecision, StudentRegistration } from '@/redux/features/authApiSlice';
import ReviewQueue, { DecisionHistory } from './ReviewQueue';
import ReviewDrawer, { Section } from './ReviewDrawer';
import { Submission, Team } from './ReviewContent';
import { decisionOutcome } from './reviewFilters';
import { formatDateTime } from './errors';

type Registration = StudentRegistration | PendingRegistrationRecord;
type Props = {
  registrations: Registration[];
  loading: boolean;
  failed: boolean;
  retry: () => void;
  busy: boolean;
  decide: (row: Registration, decision: RegistrationDecision, reason: string) => Promise<void>;
};

export default function RegistrationInbox({ registrations, loading, failed, retry, busy, decide }: Props) {
  const items = registrations.filter(row => row.status !== 'draft').map(row => {
    const name = ('pending_id' in row && row.full_name) || [row.first_name, row.last_name].filter(Boolean).join(' ');
    const key = 'pending_id' in row ? `pending-${row.pending_id}` : `student-${row.user_id}`;
    return {
      id: `${key}-${row.attempts}`, kind: 'registration', title: name || row.email || 'Student',
      subtitle: row.email, status: row.status, token: row.review_token,
      row, department: row.department, date: row.submitted_at,
      outcome: row.status === 'submitted' ? 'Needs Review' as const : decisionOutcome(row.my_review === false ? undefined : row.status),
      search: [name, row.email, row.adviser_name, ...row.proponents.flatMap(person => [person.name, person.email])].join(' '),
    };
  });
  return <ReviewQueue title="Student Registrations" icon={<UserCheck size={18} aria-hidden />}
    description="Review student accounts and research groups assigned to you."
    items={items} loading={loading} failed={failed} onRetry={retry}>
    {(item, close) => {
      const { row } = item;
      const application = 'pending_id' in row;
      const reviewed = application ? row.reviewed_at : row.approved_at;
      return <ReviewDrawer item={item} category="Student Registration" close={close} busy={busy}
        decide={(decision, reason) => decide(row, decision, reason)}>
        <Submission title={application ? 'New student account' : 'Existing student account'} department={row.department}
          adviser={row.adviser_name} date={row.submitted_at} attempt={row.attempts}>
          {application && item.outcome === 'Needs Review' && <p>Approval creates the student’s login account.</p>}
        </Submission>
        <Team leader={item.title} email={row.email} people={row.proponents} />
        {(row.my_reviews?.length || reviewed || row.reason) ? <Section title="Approval timeline">
          <DecisionHistory reviews={row.my_reviews} />
          {!row.my_reviews?.length && reviewed && <p>Reviewed {formatDateTime(reviewed)}</p>}
          {row.reason && row.reason !== row.my_reviews?.[0]?.reason && <p>Reason: {row.reason}</p>}
        </Section> : null}
      </ReviewDrawer>;
    }}
  </ReviewQueue>;
}
