'use client';

import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'react-toastify';
import { ActionSpinner, Notice } from '@/components/common/Feedback';
import InvitationCard from '@/components/common/panel/InvitationCard';
import PaginationBar from '@/components/common/panel/PaginationBar';
import Panel from '@/components/common/workflow/Panel';
import { workflowErrorText } from '@/components/common/workflow/errors';
import {
  useEndorseApplicationMutation, useGetApplicationsQuery, useGetPanelEvaluationsQuery,
  useGetPanelInvitationsQuery, useGetPanelRegistrationQuery, useRespondAssignmentMutation,
  type PanelInvitation,
} from '@/redux/features/authApiSlice';

type Stage = 'concept' | 'proposal' | 'final';
const refresh = { refetchOnMountOrArgChange: true, pollingInterval: 30000 };

export function ReviewInvitations({ queue, label }: { queue: Stage | 'nominations'; label: string }) {
  const invitations = useGetPanelInvitationsQuery(undefined, refresh);
  const registration = useGetPanelRegistrationQuery(undefined, refresh);
  const [respond, { isLoading }] = useRespondAssignmentMutation();
  const rows = invitations.data?.filter(item =>
    (item.nomination_id ? 'nominations' : item.application.stage) === queue);

  async function answer(item: PanelInvitation, accept: boolean, reason: string) {
    try {
      await respond({ assignmentID: item.assignment_id, decision: accept ? 'accept' : 'decline', reason }).unwrap();
      toast.success(accept ? 'Invitation accepted.' : 'Invitation declined.');
    } catch (error) { toast.error(workflowErrorText(error)); }
  }

  return (
    <Panel title="Your invitations" description={label} padded={false}>
      {invitations.isError ? <Notice tone="error" title="Could not load invitations" onRetry={invitations.refetch} /> :
        invitations.isLoading ? <ActionSpinner label="Loading invitations" /> :
        !rows?.length ? <p className="p-5 text-sm text-mutedSlate">No invitations awaiting your response.</p> :
        <ul className="divide-y divide-brandBorder">
          {rows.map(item => <InvitationCard key={item.assignment_id} invitation={item}
            busy={isLoading} canAccept={registration.data?.status === 'approved'} onRespond={answer} />)}
        </ul>}
    </Panel>
  );
}

export function DefenseReviews({ stage, label }: { stage: Stage; label: string }) {
  const [page, setPage] = useState(1);
  const adviser = useGetApplicationsQuery({ stage, scope: 'endorsements' }, refresh);
  const panel = useGetPanelEvaluationsQuery({ stage, tab: 'pending', page }, refresh);
  const [endorse, { isLoading }] = useEndorseApplicationMutation();
  const [notes, setNotes] = useState<Record<number, string>>({});

  async function decide(applicationID: number, endorsed: boolean) {
    try {
      await endorse({ applicationID, endorsed, comments: notes[applicationID]?.trim() }).unwrap();
      toast.success(endorsed ? 'Application endorsed for panel review.' : 'Application returned to the student.');
    } catch (error) { toast.error(workflowErrorText(error)); }
  }

  return (
    <Panel title={label} description="Applications awaiting your endorsement or panel evaluation.">
      {adviser.isError || panel.isError ?
        <Notice tone="error" title="Could not load defense reviews" onRetry={() => { adviser.refetch(); panel.refetch(); }} /> :
        adviser.isLoading || panel.isLoading ? <ActionSpinner label="Loading reviews" /> :
        !adviser.data?.length && !panel.data?.count ? <p className="text-sm text-mutedSlate">No applications awaiting your review.</p> :
        <div className="space-y-4">
          {adviser.data?.map(app => {
            const id = app.application_id;
            return <article key={id} className="space-y-3 rounded-xl border border-brandBorder bg-brandSurface/60 p-4">
              <p className="text-xs font-bold uppercase text-brandNavy">Adviser endorsement</p>
              <h3 className="break-words font-bold text-ink">{app.research_title}</h3>
              <p className="text-sm text-mutedSlate">{app.lead_researcher} · {app.department}</p>
              <Link className="rk-link" href={`/panel/evaluations/${id}`}>View application</Link>
              <label className="rk-label" htmlFor={`notes-${id}`}>Comments (required to return)</label>
              <textarea id={`notes-${id}`} className="rk-textarea" rows={2} value={notes[id] || ''}
                onChange={event => setNotes({ ...notes, [id]: event.target.value })} />
              <div className="flex flex-wrap gap-2">
                <button className="rk-btn-success rk-btn-sm" disabled={isLoading} onClick={() => decide(id, true)}>Endorse</button>
                <button className="rk-btn-secondary rk-btn-sm" disabled={isLoading || !notes[id]?.trim()} onClick={() => decide(id, false)}>Return for revision</button>
              </div>
            </article>;
          })}
          {panel.data?.tab === 'pending' && panel.data.results.map(row =>
            <article key={row.application_id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brandBorder p-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-brandNavy">{row.position_label}</p>
                <h3 className="break-words font-bold text-ink">{row.research_title}</h3>
                <p className="text-sm text-mutedSlate">{row.lead_researcher} · {row.department}</p>
              </div>
              <Link className="rk-btn-primary rk-btn-sm" href={`/panel/evaluations/${row.application_id}`}>Review application</Link>
            </article>)}
          {panel.data && <PaginationBar page={panel.data.page} totalPages={panel.data.total_pages}
            total={panel.data.count} pageSize={panel.data.page_size} onPageChange={setPage} itemLabel="evaluations" />}
        </div>}
    </Panel>
  );
}
