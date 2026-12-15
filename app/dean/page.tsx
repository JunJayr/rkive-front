'use client';

import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { FiCheckCircle, FiClock, FiDownload, FiFileText, FiShield } from 'react-icons/fi';
import { FileCheck2, Inbox, Layers, RotateCcw } from 'lucide-react';

import DeanSidebar from '@/components/common/dean/Sidebar';
import Footer from '@/components/common/Footer';
import { ActionSpinner, EmptyState, Notice, StatusBadge } from '@/components/common/Feedback';
import ApprovalProgress from '@/components/common/workflow/ApprovalProgress';
import { DeanFinalApproveCard } from '@/components/common/workflow/ApprovalActions';
import NotificationsList from '@/components/common/workflow/NotificationsList';
import ScheduleCalendar from '@/components/common/workflow/ScheduleCalendar';
import StatCard from '@/components/common/workflow/StatCard';
import Topbar from '@/components/common/workflow/Topbar';
import { workflowErrorText } from '@/components/common/workflow/errors';
import {
  useGetApplicationQuery,
  useGetApplicationsQuery,
  useLazyGetSignedFormQuery,
  type WorkflowApplication,
} from '@/redux/features/authApiSlice';

const STATUS_STYLES: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-700',
  submitted: 'bg-blue-100 text-blue-800',
  adviser_endorsed: 'bg-blue-100 text-blue-800',
  panel_review: 'bg-blue-100 text-blue-800',
  recommended: 'bg-indigo-100 text-indigo-800',
  approved: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-rose-100 text-rose-800',
  revision_required: 'bg-orange-100 text-orange-800',
};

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
      className={`w-full rounded-xl border p-3 text-left ${selected ? 'border-[#142F63] bg-blue-50' : 'border-slate-200 hover:border-slate-300'}`}
    >
      <p className="text-sm font-semibold text-slate-800">{application.research_title || 'Untitled research'}</p>
      <p className="mt-1 text-xs text-slate-500">
        {application.stage_label} · {application.lead_researcher || 'No lead researcher'} · {application.department || 'No department'}
      </p>
      <span className={`mt-2 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${STATUS_STYLES[application.status] || 'bg-slate-100'}`}>
        {(application.status || 'draft').replace(/_/g, ' ')}
      </span>
      {application.status === 'approved' && application.dean_approved_at ? (
        <span className="ml-1.5 text-[10px] font-bold text-emerald-700">Dean finally approved</span>
      ) : null}
    </button>
  );
}

export default function DeanDashboardPage() {
  const {
    data: applications = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useGetApplicationsQuery({ scope: 'all' });
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const { data: detail } = useGetApplicationQuery(selectedId ?? 0, { skip: !selectedId });
  const [getSignedForm] = useLazyGetSignedFormQuery();
  const [downloading, setDownloading] = useState(false);

  const awaitingDean = useMemo(
    () => applications.filter((app) => app.status === 'recommended'),
    [applications],
  );
  const selected = detail ?? applications.find((app) => app.application_id === selectedId) ?? awaitingDean[0] ?? applications[0] ?? null;

  const downloadSignedForm = async () => {
    if (!selected) return;
    setDownloading(true);
    try {
      const blob = await getSignedForm(selected.application_id).unwrap();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `defense_application_${selected.application_id}.docx`;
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
    <div className="flex min-h-screen bg-[#F4F6FA]">
      <DeanSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <main className="flex-1 px-5 pb-16 pt-24 sm:px-8 md:pt-10 lg:px-10">
          <div className="mx-auto w-full max-w-7xl">
            <Topbar notificationsHref="/dean#notifications" dashboardHref="/dean" />
            <header className="mb-6">
              <p className="text-xs font-bold uppercase tracking-[0.25em] text-amber-600">RKIVE / Dean</p>
              <h1 className="mt-1 flex items-center gap-2 text-3xl font-extrabold text-[#142F63]">
                <FiShield /> Dean Final Approval
              </h1>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
                Review applications recommended by Department Heads, inspect the complete approval
                history and panel signatures, then give final approval or return the application with
                a required reason. A defense is not finally approved until you act here.
              </p>
            </header>

            <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Dean queue at a glance">
              <StatCard label="Awaiting Dean final approval" value={awaitingDean.length} icon={Inbox} tone="gold" detail="Recommended by Department Heads" href="#awaiting-dean" />
              <StatCard label="Total applications" value={applications.length} icon={Layers} tone="navy" detail="Visible to your Dean account" href="#all-applications" />
              <StatCard label="Finally approved" value={applications.filter((a) => a.status === 'approved' && a.dean_approved_at).length} icon={FileCheck2} tone="success" detail="Dean approval recorded" href="#all-applications" />
              <StatCard label="Returned / revision" value={applications.filter((a) => ['revision_required', 'rejected'].includes(a.status)).length} icon={RotateCcw} tone="warning" detail="Needs group revision" href="#all-applications" />
            </section>

            {isLoading ? (
              <ActionSpinner label="Loading applications for Dean review" />
            ) : isError ? (
              <Notice
                tone="error"
                title="Applications could not be loaded."
                message={`${workflowErrorText(error)} The backend list endpoint requires a Dean (or Superadmin) account.`}
                onRetry={() => void refetch()}
              />
            ) : (
              <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
                <div className="space-y-6">
                  <section id="awaiting-dean" className="rk-card p-4">
                    <h2 className="flex items-center gap-2 text-sm font-bold text-brandNavy">
                      <FiClock /> Awaiting Dean final approval
                      <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-bold text-indigo-800">{awaitingDean.length}</span>
                    </h2>
                    <div className="mt-3 max-h-[22rem] space-y-2 overflow-y-auto pr-1">
                      {awaitingDean.length === 0 ? (
                        <p className="text-xs text-mutedSlate">No applications are currently recommended by a Department Head.</p>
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
                  </section>

                  <section id="all-applications" className="rk-card p-4">
                    <h2 className="text-sm font-bold text-brandNavy">All applications</h2>
                    <div className="mt-3 max-h-[26rem] space-y-2 overflow-y-auto pr-1">
                      {applications.length === 0 ? (
                        <p className="text-xs text-mutedSlate">No applications found.</p>
                      ) : (
                        applications.map((app) => (
                          <ApplicationRow
                            key={app.application_id}
                            application={app}
                            selected={selected?.application_id === app.application_id}
                            onSelect={() => setSelectedId(app.application_id)}
                          />
                        ))
                      )}
                    </div>
                  </section>
                </div>

                <div className="min-w-0 space-y-6">
                  {selected ? (
                    <>
                      <section className="rk-card space-y-4 p-5 sm:p-6">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <h2 className="text-lg font-bold text-brandNavy">{selected.research_title || 'Untitled research'}</h2>
                            <p className="mt-1 text-xs text-slate-500">
                              {selected.stage_label} · Attempt {selected.attempt} · {selected.department || 'No department'} · Lead: {selected.lead_researcher || '—'}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`rounded-full px-3 py-1 text-xs font-bold ${STATUS_STYLES[selected.status] || 'bg-slate-100'}`}>
                              {(selected.status || 'draft').replace(/_/g, ' ')}
                            </span>
                            <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${selected.signed_form_ready ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                              {selected.signed_form_ready ? 'Signed form available' : 'Signed form unlocks after Dean approval'}
                            </span>
                          </div>
                        </div>

                        {!!selected.proponents?.length && (
                          <p className="text-xs text-slate-600">
                            Proponents: {selected.proponents.map((p) => (typeof p === 'string' ? p : p.name)).filter(Boolean).join('; ')}
                          </p>
                        )}

                        <ApprovalProgress application={selected} />

                        <div className="rounded-2xl border border-brandBorder bg-brandSurface/60 p-4">
                          <h4 className="flex items-center gap-2 text-sm font-bold text-ink">
                            <FiFileText size={16} className="text-brandNavy" /> Document Preview
                          </h4>
                          <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                            <div><dt className="font-bold text-slate-500">Defense stage</dt><dd className="mt-0.5 text-slate-800">{selected.stage_label} · Attempt {selected.attempt}</dd></div>
                            <div><dt className="font-bold text-slate-500">Department</dt><dd className="mt-0.5 text-slate-800">{selected.department || '—'}</dd></div>
                            <div><dt className="font-bold text-slate-500">Lead researcher</dt><dd className="mt-0.5 text-slate-800">{selected.lead_researcher || '—'}</dd></div>
                            <div><dt className="font-bold text-slate-500">Proponents</dt><dd className="mt-0.5 text-slate-800">{selected.proponents?.length ? selected.proponents.map((p) => (typeof p === 'string' ? p : p.name)).filter(Boolean).join('; ') : '—'}</dd></div>
                            <div><dt className="font-bold text-slate-500">Panel signatures</dt><dd className="mt-0.5 text-slate-800">{selected.panel_confirmations ? `${selected.panel_confirmations.approved.length} approved` : '—'}</dd></div>
                            <div><dt className="font-bold text-slate-500">Official form</dt><dd className="mt-0.5 text-slate-800">{selected.signed_form_ready ? 'Ready — all approvals and signatures complete' : 'Locked until Dean final approval'}</dd></div>
                          </dl>
                          {selected.signed_form_ready && (
                            <button
                              type="button"
                              disabled={downloading}
                              onClick={() => void downloadSignedForm()}
                              className="rk-button-secondary mt-4 inline-flex items-center gap-2 disabled:opacity-50"
                            >
                              <FiDownload size={15} /> {downloading ? 'Preparing…' : 'Download official signed form'}
                            </button>
                          )}
                        </div>
                      </section>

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

            <section id="schedules" className="mt-8">
              <ScheduleCalendar
                schedules={applications.flatMap((a) => (a.schedule ? [a.schedule] : []))}
                title="Defense schedules"
                emptyText="No defense schedules are attached to applications in this list."
              />
            </section>

            <section id="notifications" className="mt-8">
              <NotificationsList limit={6} />
            </section>

            <p className="mt-6 flex items-center gap-2 text-xs text-mutedSlate">
              <FiCheckCircle className="shrink-0 text-emerald-600" />
              Only Dean accounts (or Superadmin oversight) can record final approval. Ordinary administrator accounts are excluded by both this interface layout and the backend.
              <StatusBadge status="approved" />
            </p>
          </div>
        </main>
        <Footer />
      </div>
    </div>
  );
}
