'use client';

import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { Download, FileCheck2, Inbox, Layers, RotateCcw, Search } from 'lucide-react';

import { ActionSpinner, EmptyState, Notice, StatusBadge } from '@/components/common/Feedback';
import ApprovalProgress from '@/components/common/workflow/ApprovalProgress';
import { DeanFinalApproveCard } from '@/components/common/workflow/ApprovalActions';
import ScheduleCalendar from '@/components/common/workflow/ScheduleCalendar';
import { ScheduleActions } from '@/components/common/workflow/DefenseScheduleFields';
import { Documents } from '@/components/common/workflow/ReviewContent';
import StatCard from '@/components/common/workflow/StatCard';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import Panel from '@/components/common/workflow/Panel';
import { workflowErrorText } from '@/components/common/workflow/errors';
import {
  useGetApplicationQuery,
  useGetApplicationsQuery,
  useLazyGetSignedFormQuery,
  type WorkflowApplication,
} from '@/redux/features/authApiSlice';

function ApplicationRow({
  application,
  selected,
  onSelect,
}: {
  application: WorkflowApplication;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`w-full rounded-lg border p-3 text-left transition ${
        selected
          ? 'border-brandNavy bg-brandNavy-50'
          : 'border-brandBorder bg-white hover:border-brandNavy-200'
      }`}
    >
      <p className="line-clamp-2 text-[13px] font-bold text-ink">{application.research_title || 'Untitled research'}</p>
      <p className="mt-1 line-clamp-1 text-xs text-mutedSlate">
        {application.stage_label} · {application.lead_researcher || 'No lead researcher'} · {application.department || 'No department'}
      </p>
      <span className="mt-2 flex flex-wrap items-center gap-1.5">
        <StatusBadge status={application.status} />
        {application.status === 'approved' && application.dean_approved_at ? (
          <span className="text-[11px] font-bold text-[#0c5c3f]">Dean finally approved</span>
        ) : null}
      </span>
    </button>
  );
}

export function DeanDashboardContent({ page = '', initialId = null }: { page?: string; initialId?: number | null }) {
  const {
    data: applications = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useGetApplicationsQuery({ scope: 'all' }, { pollingInterval: 30000, refetchOnMountOrArgChange: true });
  const [selectedId, setSelectedId] = useState(initialId);
  const [getSignedForm] = useLazyGetSignedFormQuery();
  const [downloading, setDownloading] = useState(false);
  const [query, setQuery] = useState('');

  const awaitingDean = useMemo(
    () => applications.filter((app) => app.status === 'recommended'),
    [applications],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return applications;
    return applications.filter((app) =>
      [app.research_title, app.lead_researcher, app.department, app.status, app.stage_label]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [applications, query]);

  const choices = page === 'awaiting-dean' ? awaitingDean : filtered;
  const active = choices.find(app => app.application_id === selectedId) ?? choices[0];
  const { currentData: detail } = useGetApplicationQuery(active?.application_id ?? 0, {
    skip: !active || !page || page === 'dean-schedules', refetchOnMountOrArgChange: true, pollingInterval: 30000,
  });
  const selected = detail ?? active;

  const downloadSignedForm = async () => {
    if (!selected) return;
    setDownloading(true);
    try {
      const blob = await getSignedForm(selected.application_id).unwrap();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `defense_application_${selected.application_id}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      toast.error(workflowErrorText(err));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      {!page && <>
      <DashboardHeader
        eyebrow="RKIVE / Dean"
        title="Dean Final Approval"
        subtitle="Review applications recommended by Department Heads, inspect the complete approval history and panel signatures, then give final approval or return the application with a required reason. A defense is not finally approved until you act here."
      />

      <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Dean queue at a glance">
        <StatCard label="Awaiting Dean final approval" value={awaitingDean.length} icon={Inbox} tone="gold" detail="Recommended by Department Heads" href="/faculty/awaiting-dean" />
        <StatCard label="Total applications" value={applications.length} icon={Layers} tone="navy" detail="Visible to your Dean account" href="/faculty/all-applications" />
        <StatCard label="Finally approved" value={applications.filter((a) => a.status === 'approved' && a.dean_approved_at).length} icon={FileCheck2} tone="success" detail="Dean approval recorded" href="/faculty/all-applications" />
        <StatCard label="Returned / revision" value={applications.filter((a) => ['revision_required', 'rejected'].includes(a.status)).length} icon={RotateCcw} tone="warning" detail="Needs group revision" href="/faculty/all-applications" />
      </section>
      </>}
      {(page === 'awaiting-dean' || page === 'all-applications') && <>
      {isLoading ? (
        <ActionSpinner label="Loading applications for Dean review" />
      ) : isError ? (
        <Notice
          tone="error"
          title="Applications could not be loaded."
          message={`${workflowErrorText(error)} The backend list endpoint requires a Dean account.`}
          onRetry={() => void refetch()}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
          <div className="min-w-0 space-y-6">
            {page === 'awaiting-dean' ? (
            <Panel
              id="awaiting-dean"
              title={
                <span className="flex items-center gap-2">
                  Awaiting Dean final approval
                  <span className="rounded-md bg-brandGold/20 px-2 py-0.5 text-xs font-bold text-[#7c5c10]">{awaitingDean.length}</span>
                </span>
              }
              padded={false}
            >
              <div className="rk-scroll max-h-[22rem] space-y-2 overflow-y-auto p-4">
                {awaitingDean.length === 0 ? (
                  <p className="text-xs leading-5 text-mutedSlate">No applications are currently recommended by a Department Head.</p>
                ) : (
                  awaitingDean.map((app) => (
                    <ApplicationRow
                      key={app.application_id}
                      application={app}
                      selected={selected?.application_id === app.application_id}
                      onSelect={() => setSelectedId(app.application_id)}
                    />
                  ))
                )}
              </div>
            </Panel>
            ) : (
            <Panel id="all-applications" title="All applications" padded={false}>
              <div className="border-b border-brandBorder p-4">
                <div className="relative">
                  <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mutedSlate" aria-hidden />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search title, researcher, department…"
                    aria-label="Search applications"
                    className="rk-input !pl-9"
                  />
                </div>
              </div>
              <div className="rk-scroll max-h-[26rem] space-y-2 overflow-y-auto p-4">
                {filtered.length === 0 ? (
                  <p className="text-xs text-mutedSlate">{query ? 'No applications match your search.' : 'No applications found.'}</p>
                ) : (
                  filtered.map((app) => (
                    <ApplicationRow
                      key={app.application_id}
                      application={app}
                      selected={selected?.application_id === app.application_id}
                      onSelect={() => setSelectedId(app.application_id)}
                    />
                  ))
                )}
              </div>
            </Panel>
            )}
          </div>

          <div className="min-w-0 space-y-6">
            {selected ? (
              <>
                <Panel padded={false}>
                  <div className="space-y-5 px-5 py-5 sm:px-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="font-sans text-lg font-bold text-ink">{selected.research_title || 'Untitled research'}</h2>
                        <p className="mt-1 text-xs text-mutedSlate">
                          {selected.stage_label} · Attempt {selected.attempt} · {selected.department || 'No department'} · Lead: {selected.lead_researcher || '—'}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={selected.status} />
                        <StatusBadge
                          status={selected.signed_form_ready ? 'approved' : 'pending'}
                          label={selected.signed_form_ready ? 'Signed form available' : 'Signed form unlocks after Dean approval'}
                        />
                      </div>
                    </div>

                    {!!selected.proponents?.length && (
                      <p className="text-xs leading-5 text-mutedSlate">
                        <span className="font-semibold text-ink">Proponents:</span>{' '}
                        {selected.proponents.map((p) => (typeof p === 'string' ? p : p.name)).filter(Boolean).join('; ')}
                      </p>
                    )}

                    <ApprovalProgress application={selected} />

                    <div className="rounded-xl border border-brandBorder bg-brandSurface/60 p-4">
                      <h4 className="font-sans text-sm font-bold text-ink">Application summary</h4>
                      <dl className="mt-3 grid gap-x-6 gap-y-3 text-xs sm:grid-cols-2">
                        <div><dt className="font-bold text-mutedSlate">Defense stage</dt><dd className="mt-0.5 text-sm text-ink">{selected.stage_label} · Attempt {selected.attempt}</dd></div>
                        <div><dt className="font-bold text-mutedSlate">Department</dt><dd className="mt-0.5 text-sm text-ink">{selected.department || '—'}</dd></div>
                        <div><dt className="font-bold text-mutedSlate">Lead researcher</dt><dd className="mt-0.5 text-sm text-ink">{selected.lead_researcher || '—'}</dd></div>
                        <div><dt className="font-bold text-mutedSlate">Proponents</dt><dd className="mt-0.5 text-sm text-ink">{selected.proponents?.length ? selected.proponents.map((p) => (typeof p === 'string' ? p : p.name)).filter(Boolean).join('; ') : '—'}</dd></div>
                        <div><dt className="font-bold text-mutedSlate">Panel signatures</dt><dd className="mt-0.5 text-sm text-ink">{selected.panel_confirmations ? `${selected.panel_confirmations.approved.length} approved` : '—'}</dd></div>
                        <div><dt className="font-bold text-mutedSlate">Defense schedule</dt><dd>{selected.scheduling_status_label} · {selected.approval_status_label}
                          {selected.schedule && <p>{selected.schedule.date} · {selected.schedule.start_time}–{selected.schedule.end_time} · {selected.schedule.venue_or_link}</p>}
                          {selected.schedule?.can_authorize && <ScheduleActions schedule={selected.schedule} />}</dd></div>
                        <div><dt className="font-bold text-mutedSlate">Official form</dt><dd className="mt-0.5 text-sm text-ink">{selected.signed_form_ready ? 'Ready — all approvals and signatures complete' : selected.signed_form_reason || 'Locked until Dean final approval'}</dd></div>
                      </dl>
                      {selected.signed_form_ready && <Documents inline previewOnly key={selected.pdf_file}
                        file={selected.pdf_file} path={`application/${selected.application_id}/${selected.attempt}`} />}
                      {selected.signed_form_ready && (
                        <button
                          type="button"
                          disabled={downloading}
                          onClick={() => void downloadSignedForm()}
                          className="rk-btn-secondary mt-4 inline-flex items-center gap-2 disabled:opacity-50"
                        >
                          <Download size={15} aria-hidden /> {downloading ? 'Preparing…' : 'Download official signed form'}
                        </button>
                      )}
                    </div>
                  </div>
                </Panel>

                <DeanFinalApproveCard
                  application={selected}
                  onDecided={() => void refetch()}
                />

                {selected.status === 'approved' && selected.dean_approved_at && (
                  <Notice
                    tone="success"
                    title="Finally approved"
                    message={`Dean final approval recorded on ${new Date(selected.dean_approved_at).toLocaleString()}${selected.dean_approved_by ? ` by ${selected.dean_approved_by}` : ''}${selected.has_final_signature ? ' · Dean signature attached to this defense.' : '.'}`}
                  />
                )}
              </>
            ) : (
              <EmptyState title="No application selected" description="Applications recommended by Department Heads will appear here for your final decision." />
            )}
          </div>
        </div>
      )}
      </>}
      {page === 'dean-schedules' &&
      <section id="dean-schedules" className="mt-8">
        <ScheduleCalendar
          schedules={applications.flatMap((a) => (a.schedule?.published ? [a.schedule] : []))}
          title="Defense schedules"
          emptyText="No defense schedules are attached to applications in this list."
        />
      </section>}

      <p className="mt-6 max-w-3xl text-xs leading-5 text-mutedSlate">
        Only Dean accounts can record final approval. Administrator accounts are excluded by both this interface layout and the backend.
      </p>
    </>
  );
}
