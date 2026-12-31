'use client';

import { useMemo, useState } from 'react';
import { BookOpen, Check, PencilLine, RefreshCw, Search, X } from 'lucide-react';

import Sidebar from '@/components/common/admin/Sidebar';
import { EmptyState, Notice, StatusBadge } from '@/components/common/Feedback';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import { useGetAdminManuscriptsQuery, useReviewManuscriptMutation } from '@/redux/features/authApiSlice';
import PeriodFilter from '@/components/common/workflow/PeriodFilter';

type Manuscript = {
  manuscriptID: number;
  title: string;
  description?: string;
  authors?: string[];
  department?: string | null;
  program?: string | null;
  year_completed?: number | null;
  status: string;
  visibility: string;
  allow_download: boolean;
  created_at?: string | null;
  submitted_by?: string | null;
  keywords?: string[];
  category?: string | null;
};

const statusOptions = ['', 'pending', 'under_review', 'revision_required', 'approved', 'rejected'] as const;

export default function AdminManuscriptPage() {
  const [period, setPeriod] = useState('');
  const [status, setStatus] = useState<string>('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [comments, setComments] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const args = useMemo(() => ({ status: status || undefined, q: query || undefined, period }), [status, query, period]);
  const { currentData: data = [], isLoading, isError, refetch, isFetching } = useGetAdminManuscriptsQuery(args);
  const [reviewManuscript] = useReviewManuscriptMutation();

  const onReview = async (m: Manuscript, decision: 'approved' | 'rejected' | 'revision_required') => {
    setBusy(m.manuscriptID);
    setNotice(null);
    try {
      await reviewManuscript({ manuscriptID: m.manuscriptID, status: decision, comments: comments[m.manuscriptID] || '' }).unwrap();
      setNotice({ type: 'ok', text: `Manuscript #${m.manuscriptID} marked as ${decision.replace('_', ' ')}.` });
      setComments((prev) => ({ ...prev, [m.manuscriptID]: '' }));
      refetch();
    } catch (e: any) {
      setNotice({ type: 'err', text: e?.data?.error || 'Unable to record review decision.' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <DashboardShell sidebar={<Sidebar />} notificationsHref="/admin#notifications" dashboardHref="/admin">
      <DashboardHeader
        eyebrow="Administration"
        title="Manuscript Review"
        subtitle="Review submitted manuscripts and record official approval decisions. Only approved manuscripts become eligible for repository publication based on visibility rules."
      />

      {notice && (
        <div className="mb-6">
          <Notice
            tone={notice.type === 'ok' ? 'success' : 'error'}
            title={notice.type === 'ok' ? 'Decision recorded' : 'Action needed'}
            message={notice.text}
          />
        </div>
      )}

      <section className="rk-card mb-6 p-4 sm:p-5" aria-label="Manuscript search filters">
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-end">
          <PeriodFilter value={period} change={setPeriod} />
          <div className="min-w-0 flex-1">
            <label htmlFor="q" className="rk-label">Search</label>
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mutedSlate" aria-hidden />
              <input
                id="q"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && setQuery(q)}
                placeholder="Title, author, keyword, category…"
                className="rk-input !pl-9"
              />
            </div>
          </div>
          <div className="w-full lg:w-56">
            <label htmlFor="status" className="rk-label">Status</label>
            <select id="status" value={status} onChange={(e) => setStatus(e.target.value)} className="rk-input">
              <option value="">All statuses</option>
              {statusOptions.filter(Boolean).map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
            </select>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setQuery(q)} className="rk-btn-primary">Apply</button>
            <button
              type="button"
              onClick={() => { setQ(''); setQuery(''); setStatus(''); setPeriod(''); refetch(); }}
              className="rk-btn-secondary"
            >
              <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} aria-hidden /> Reset
            </button>
          </div>
        </div>
      </section>

      {isLoading ? (
        <div className="space-y-3" role="status" aria-label="Loading manuscripts">
          <div className="rk-skeleton h-44 w-full" />
          <div className="rk-skeleton h-44 w-full" />
        </div>
      ) : isError ? (
        <Notice tone="error" title="Unable to load manuscripts." message="Admin or staff access is required." onRetry={() => void refetch()} />
      ) : data.length === 0 ? (
        <EmptyState
          title="No manuscripts found"
          description="Try adjusting filters or wait for new submissions."
          action={status || query ? (
            <button type="button" onClick={() => { setQ(''); setQuery(''); setStatus(''); refetch(); }} className="rk-btn-secondary rk-btn-sm">
              Clear filters
            </button>
          ) : undefined}
        />
      ) : (
        <div className="space-y-4">
          {data.map((m: Manuscript) => {
            const busyRow = busy === m.manuscriptID;
            return (
              <article key={m.manuscriptID} className="rk-card p-5">
                <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={m.status} />
                      <span className="rk-badge rk-badge--neutral">{m.visibility}</span>
                      <span className={`rk-badge ${m.allow_download ? 'rk-badge--info' : 'rk-badge--neutral'}`}>
                        {m.allow_download ? 'Download enabled' : 'View only'}
                      </span>
                    </div>
                    <h2 className="mt-2.5 font-sans text-base font-bold text-ink">{m.title}</h2>
                    <p className="mt-1 text-sm text-mutedSlate">{(m.authors || []).join(', ') || 'Authors not specified'}</p>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-mutedSlate">
                      <span className="rk-id">ID #{m.manuscriptID}</span>
                      {m.department && <span>{m.department}</span>}
                      {m.program && <span>{m.program}</span>}
                      {m.year_completed && <span className="tabular-nums">{m.year_completed}</span>}
                      {m.submitted_by && <span>Submitted by: {m.submitted_by}</span>}
                      {m.created_at && <span>Created: {m.created_at}</span>}
                    </div>
                    {(m.keywords?.length || m.category) ? (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {m.category && <span className="rk-badge rk-badge--gold">{m.category}</span>}
                        {(m.keywords || []).slice(0, 8).map((k) => (
                          <span key={k} className="rounded-md bg-brandSurface px-2 py-0.5 text-[11px] font-semibold text-mutedSlate ring-1 ring-brandBorder">{k}</span>
                        ))}
                      </div>
                    ) : null}
                    {m.description ? <p className="mt-3 line-clamp-3 text-sm leading-6 text-mutedSlate">{m.description}</p> : null}
                  </div>

                  <div className="w-full shrink-0 xl:w-[22rem]">
                    <label htmlFor={`comments-${m.manuscriptID}`} className="rk-label">
                      Review note <span className="font-normal text-mutedSlate">(optional)</span>
                    </label>
                    <textarea
                      id={`comments-${m.manuscriptID}`}
                      value={comments[m.manuscriptID] || ''}
                      onChange={(e) => setComments((prev) => ({ ...prev, [m.manuscriptID]: e.target.value }))}
                      rows={3}
                      placeholder="Add context for approval, revision, or rejection…"
                      className="rk-textarea"
                    />
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" disabled={busyRow} onClick={() => void onReview(m, 'approved')} className="rk-btn-success rk-btn-sm disabled:opacity-60">
                        <Check size={13} aria-hidden /> Approve
                      </button>
                      <button type="button" disabled={busyRow} onClick={() => void onReview(m, 'revision_required')} className="rk-btn-amber rk-btn-sm disabled:opacity-60">
                        <PencilLine size={13} aria-hidden /> Request revision
                      </button>
                      <button type="button" disabled={busyRow} onClick={() => void onReview(m, 'rejected')} className="rk-btn-danger rk-btn-sm disabled:opacity-60">
                        <X size={13} aria-hidden /> Reject
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <p className="mt-6 flex items-center gap-2 text-xs text-mutedSlate">
        <BookOpen size={13} aria-hidden /> Decisions are recorded against the manuscript and visible in the repository review history.
      </p>
    </DashboardShell>
  );
}
