'use client';

import { useEffect, useState } from 'react';
import Drawer from './workflow/Drawer';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Check,
  Copy,
  Download,
  Eye,
  FileText,
  Lock,
  Tag,
  Users,
  X,
} from 'lucide-react';

import { Notice, StatusBadge } from '@/components/common/Feedback';
import {
  useGetRepositoryManuscriptQuery,
  useGetRelatedManuscriptsQuery,
  useAddBookmarkMutation,
  useRemoveBookmarkMutation,
} from '@/redux/features/authApiSlice';

function formatDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

function visibilityLabel(v?: string) {
  if (v === 'public') return 'Public';
  if (v === 'restricted') return 'Restricted';
  return 'Institution';
}

function SectionHeading({ icon: Icon, children }: { icon: typeof FileText; children: React.ReactNode }) {
  return (
    <h2 className="mb-3 flex items-center gap-2 font-sans text-[13px] font-bold uppercase tracking-wide text-mutedSlate">
      <Icon size={15} className="text-brandNavy" aria-hidden /> {children}
    </h2>
  );
}

export default function ManuscriptDrawer({ id, close }: { id: string; close: () => void }) {
  const [stack, setStack] = useState([id]);
  const current = stack[stack.length - 1];
  return <Manuscript key={current} manuscriptID={current} close={close}
    back={stack.length > 1 ? () => setStack(stack.slice(0, -1)) : undefined}
    open={next => setStack([...stack, next])} />;
}

function Manuscript({ manuscriptID, close, open, back }: {
  manuscriptID: string; close: () => void; open: (id: string) => void; back?: () => void;
}) {

  const { data: manuscript, isLoading, isFetching, isError } = useGetRepositoryManuscriptQuery(manuscriptID ?? '', {
    skip: !manuscriptID, refetchOnMountOrArgChange: true,
  });
  const { data: related = [] } = useGetRelatedManuscriptsQuery(manuscriptID ?? '', {
    skip: !manuscriptID || !manuscript,
  });

  const [addBookmark, { isLoading: addingBookmark }] = useAddBookmarkMutation();
  const [removeBookmark, { isLoading: removingBookmark }] = useRemoveBookmarkMutation();
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (manuscript) setIsBookmarked(!!manuscript.is_bookmarked);
  }, [manuscript]);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [downloadLoading, setDownloadLoading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const toggleBookmark = async () => {
    if (!manuscriptID) return;
    try {
      if (isBookmarked) {
        await removeBookmark(manuscriptID).unwrap();
        setIsBookmarked(false);
      } else {
        await addBookmark(manuscriptID).unwrap();
        setIsBookmarked(true);
      }
    } catch {
      // keep state; detail remains source of truth on reload
    }
  };

  const citationText = manuscript
    ? `${(manuscript.authors ?? []).join(', ') || 'Unknown Author'} (${manuscript.year_completed ?? 'n.d.'}). ${manuscript.title}. ${[manuscript.department, manuscript.program].filter(Boolean).join(', ') || 'RKIVE Repository'}${manuscript.published_at || manuscript.approved_at ? `. Published ${formatDate(manuscript.published_at || manuscript.approved_at)}` : ''}.`
    : '';

  const copyCitation = async () => {
    try {
      await navigator.clipboard?.writeText(citationText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  const handleDownload = async () => {
    if (!manuscriptID) return;
    setDownloadLoading(true);
    setDownloadError(null);
    try {
      const host = process.env.NEXT_PUBLIC_HOST || '';
      const res = await fetch(`${host}/api/repository/manuscripts/${manuscriptID}/download/`, {
        method: 'GET',
        credentials: 'include',
      });
      if (!res.ok) {
        if (res.status === 403) throw new Error('Download is not permitted for this manuscript.');
        throw new Error('Download is not available.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const disposition = res.headers.get('Content-Disposition') || '';
      const match = disposition.match(/filename="?([^"]+)"?/);
      a.download = match?.[1] || `manuscript-${manuscriptID}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      setDownloadError(e?.message || 'Failed to download.');
    } finally {
      setDownloadLoading(false);
    }
  };

  const handlePreview = async () => {
    if (!manuscriptID) return;
    if (previewUrl) {
      setShowPreview(true);
      return;
    }
    setPreviewLoading(true);
    setPreviewError(null);
    try {
      const host = process.env.NEXT_PUBLIC_HOST || '';
      const res = await fetch(`${host}/api/repository/manuscripts/${manuscriptID}/preview/`, {
        method: 'GET',
        credentials: 'include',
      });
      if (!res.ok) {
        throw new Error(res.status === 404 ? 'Preview is not available for this manuscript.' : 'Failed to load preview.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      setShowPreview(true);
    } catch (e: any) {
      setPreviewError(e?.message || 'Failed to load preview.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const detailRows: [string, React.ReactNode][] = manuscript
    ? [
        ['Adviser', manuscript.adviser || '—'],
        ['Department', manuscript.department || '—'],
        ['Program', manuscript.program || '—'],
        ['Year completed', manuscript.year_completed ?? '—'],
        ['Published / Approved', formatDate(manuscript.published_at || manuscript.approved_at) || '—'],
        ['Visibility', visibilityLabel(manuscript.visibility)],
        ['Panel / Committee', (manuscript.panel_members?.length ?? 0) > 0 ? manuscript.panel_members.join(', ') : '—'],
      ]
    : [];

  return (
      <Drawer title="Manuscript Details" subtitle={manuscript?.department || 'Research Repository'} close={close}>
        {back && <button className="rk-link inline-flex items-center gap-1.5 text-sm" onClick={back}>
          <ArrowLeft size={14} aria-hidden /> Previous manuscript
        </button>}

        {(isLoading || isFetching) && (
          <div className="space-y-4" role="status" aria-label="Loading research details">
            <div className="rk-skeleton h-40 w-full" />
            <div className="rk-skeleton h-64 w-full" />
          </div>
        )}

        {isError && !isFetching && (
          <Notice
            tone="error"
            title="Research not available"
            message="This manuscript may not exist, may not be approved, or you may not have permission to view it."
          />
        )}

        {manuscript && !isFetching && !isError && (
          <article className="space-y-5 [&_.rk-card]:shadow-none">
            {/* Header */}
            <header className="rounded-xl border border-brandBorder p-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="grid size-10 place-items-center rounded-full bg-brandNavy text-brandGold"><BookOpen size={19} aria-hidden /></span>
                  <StatusBadge status="approved" label="Approved" />
                  <span className="rk-badge rk-badge--neutral">{visibilityLabel(manuscript.visibility)}</span>
                  {manuscript.category && <span className="rk-badge rk-badge--gold">{manuscript.category}</span>}
                  {manuscript.year_completed && <span className="rk-badge rk-badge--neutral tabular-nums">{manuscript.year_completed}</span>}
                </div>
                <button
                  type="button"
                  onClick={() => void toggleBookmark()}
                  disabled={addingBookmark || removingBookmark}
                  aria-pressed={isBookmarked}
                  className={`${isBookmarked ? 'rk-btn-amber' : 'rk-btn-secondary'} rk-btn-sm shrink-0 disabled:opacity-60`}
                >
                  <Bookmark size={15} className={isBookmarked ? 'fill-current' : ''} aria-hidden />
                  {isBookmarked ? 'Saved to collection' : 'Save to collection'}
                </button>
              </div>
              <h3 className="mt-3 text-lg font-semibold leading-snug text-brandNavy">{manuscript.title}</h3>
              {(manuscript.authors?.length ?? 0) > 0 && (
                <p className="mt-3 flex items-start gap-2 text-sm text-mutedSlate">
                  <Users size={15} className="mt-0.5 shrink-0" aria-hidden />
                  <span>{manuscript.authors.join(', ')}</span>
                </p>
              )}
            </header>

            <div className="space-y-5">
              <div className="min-w-0 space-y-5">
                <section className="rk-card px-5 py-5 sm:px-6">
                  <SectionHeading icon={FileText}>Abstract</SectionHeading>
                  <p className="whitespace-pre-line text-sm leading-6 text-ink">
                    {manuscript.description || 'No abstract provided.'}
                  </p>
                </section>

                {(manuscript.keywords?.length ?? 0) > 0 && (
                  <section className="rk-card px-5 py-5 sm:px-6">
                    <SectionHeading icon={Tag}>Keywords</SectionHeading>
                    <div className="flex flex-wrap gap-1.5">
                      {manuscript.keywords.map((kw: string) => (
                        <span key={kw} className="rounded-md bg-brandSurface px-2.5 py-1 text-xs font-semibold text-ink ring-1 ring-brandBorder">{kw}</span>
                      ))}
                    </div>
                  </section>
                )}

                <section className="rk-card px-5 py-5 sm:px-6">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <SectionHeading icon={BookOpen}>Citation</SectionHeading>
                    <button type="button" onClick={() => void copyCitation()} className="rk-btn-secondary rk-btn-sm">
                      {copied ? <Check size={13} aria-hidden /> : <Copy size={13} aria-hidden />} {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="text-sm leading-7 text-mutedSlate">{citationText}</p>
                </section>

                <section className="rk-card px-5 py-5 sm:px-6">
                  <SectionHeading icon={BookOpen}>Document access</SectionHeading>
                  <p className="text-sm leading-6 text-mutedSlate">
                    Preview and download are provided through secure, permission-checked access.
                    {!manuscript.allow_download && (
                      <span className="mt-1.5 flex items-center gap-1.5 text-xs font-medium">
                        <Lock size={13} aria-hidden /> Download is not enabled for this manuscript.
                      </span>
                    )}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button type="button" onClick={() => void handlePreview()} disabled={previewLoading} className="rk-btn-primary disabled:opacity-60">
                      <Eye size={16} aria-hidden /> {previewLoading ? 'Loading preview…' : previewUrl ? 'Show preview' : 'Preview PDF'}
                    </button>
                    <button type="button" onClick={() => void handleDownload()} disabled={downloadLoading || !manuscript.allow_download} title={manuscript.allow_download ? 'Download PDF' : 'Download not enabled'} className="rk-btn-secondary disabled:cursor-not-allowed disabled:opacity-50">
                      <Download size={16} aria-hidden /> {downloadLoading ? 'Downloading…' : 'Download PDF'}
                    </button>
                  </div>
                  {(previewError || downloadError) && (
                    <p className="rk-error-text mt-3 text-sm" role="alert">{previewError || downloadError}</p>
                  )}
                  {showPreview && previewUrl && (
                    <div className="mt-5 overflow-hidden rounded-xl border border-brandBorder">
                      <div className="flex items-center justify-between border-b border-brandBorder bg-brandSurface px-4 py-2.5">
                        <p className="font-sans text-[13px] font-bold text-ink">PDF preview</p>
                        <button type="button" onClick={() => setShowPreview(false)} className="rk-btn-ghost rk-btn-sm gap-1.5">
                          <X size={13} aria-hidden /> Hide
                        </button>
                      </div>
                      <iframe title="Manuscript PDF preview" src={previewUrl} className="h-[70vh] min-h-[420px] w-full bg-slate-100" />
                    </div>
                  )}
                </section>
              </div>

              <aside className="rounded-xl border border-brandBorder bg-brandSurface/60 p-4" aria-label="Manuscript details">
                <h2 className="mb-2 font-sans text-[13px] font-bold uppercase tracking-wide text-mutedSlate">Details</h2>
                <dl className="divide-y divide-brandBorder/70">
                  {detailRows.map(([label, value]) => (
                    <div key={label} className="py-3">
                      <dt className="text-[11px] font-bold uppercase tracking-wide text-mutedSlate/80">{label}</dt>
                      <dd className="mt-1 text-sm font-medium text-ink">{value}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-2 grid grid-cols-2 gap-3 border-t border-brandBorder pt-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wide text-mutedSlate/80">Views</p>
                    <p className="mt-1 font-sans text-xl font-bold tabular-nums text-brandNavy">{manuscript.view_count ?? 0}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wide text-mutedSlate/80">Downloads</p>
                    <p className="mt-1 font-sans text-xl font-bold tabular-nums text-brandNavy">{manuscript.download_count ?? 0}</p>
                  </div>
                </div>
              </aside>
            </div>

            {related.length > 0 && (
              <section className="rk-card mt-6 px-5 py-5 sm:px-6" aria-label="Related research">
                <h2 className="font-sans text-[15px] font-bold text-ink">Related research</h2>
                <p className="mt-0.5 text-xs text-mutedSlate">Similar approved manuscripts you may find useful.</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {related.map((item: any) => (
                    <button key={item.manuscriptID} onClick={() => open(String(item.manuscriptID))} className="group rounded-lg border border-brandBorder p-4 text-left transition hover:border-brandNavy-200 hover:shadow-rk">
                      <p className="line-clamp-2 text-sm font-bold text-ink group-hover:text-brandNavy">{item.title}</p>
                      <p className="mt-1.5 text-xs text-mutedSlate">{(item.authors ?? []).slice(0, 2).join(', ') || '—'}{item.year_completed ? ` · ${item.year_completed}` : ''}</p>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </article>
        )}
      </Drawer>
  );
}
