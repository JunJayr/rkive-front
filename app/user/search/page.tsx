'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import ManuscriptDrawer from '@/components/common/ManuscriptDrawer';
import { RecordDetails } from '@/components/common/workflow/RecordDetails';
import {
  ArrowRight,
  Bookmark,
  FileText,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';

import Sidebar from '@/components/common/Sidebar';
import { EmptyState, Notice, StatusBadge } from '@/components/common/Feedback';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Layout from '@/components/utils/Layout';
import { useSearchManuscriptsQuery } from '@/redux/features/authApiSlice';

type Manuscript = {
  manuscriptID: number;
  title?: string;
  description?: string;
  authors?: string[];
  adviser?: string | null;
  department?: string | null;
  program?: string | null;
  year_completed?: number | null;
  keywords?: string[];
  category?: string | null;
};

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'title', label: 'Title A–Z' },
  { value: 'year_desc', label: 'Year (newest)' },
  { value: 'year_asc', label: 'Year (oldest)' },
  { value: 'most_viewed', label: 'Most viewed' },
  { value: 'most_downloaded', label: 'Most downloaded' },
];

function normalize(data: any): { results: Manuscript[]; count?: number } {
  if (Array.isArray(data)) return { results: data };
  return { results: data?.results ?? [], count: data?.count };
}

function BrowseResearchContent() {
  const router = useRouter();
  const { manuscriptID } = useParams<{ manuscriptID?: string }>();
  const [selected, setSelected] = useState<string>();
  const active = selected ?? manuscriptID;
  const searchParams = useSearchParams();

  const query = searchParams.get('q')?.trim() ?? '';
  const [searchTerm, setSearchTerm] = useState(query);
  const [showFilters, setShowFilters] = useState(false);

  const readFilters = () => ({
    author: searchParams.get('author') ?? '',
    department: searchParams.get('department') ?? '',
    program: searchParams.get('program') ?? '',
    year: searchParams.get('year') ?? '',
    keyword: searchParams.get('keyword') ?? '',
    category: searchParams.get('category') ?? '',
    sort: searchParams.get('sort') ?? 'newest',
  });

  const [filters, setFilters] = useState(readFilters);

  useEffect(() => {
    setSearchTerm(query);
    setFilters(readFilters());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    const hasAny = ['author','department','program','year','keyword','category'].some((k) => searchParams.get(k));
    if (hasAny) setShowFilters(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { data, isLoading, isFetching, isError, refetch } = useSearchManuscriptsQuery({ q: query, ...filters } as any);
  const { results: manuscripts, count } = useMemo(() => normalize(data), [data]);

  const push = (nextQ: string, nextFilters = filters) => {
    const params = new URLSearchParams();
    if (nextQ) params.set('q', nextQ);
    (Object.entries(nextFilters) as [string, string][]).forEach(([k, v]) => {
      if (!v) return;
      if (k === 'sort' && v === 'newest') return;
      params.set(k, v);
    });
    const qs = params.toString();
    router.push(qs ? `/user/search?${qs}` : '/user/search');
  };

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    push(searchTerm.trim(), filters);
  };

  const updateFilter = (key: keyof typeof filters, value: string) => {
    const next = { ...filters, [key]: value };
    setFilters(next);
    push(searchTerm.trim(), next);
  };

  const clearAll = () => {
    const next = { author: '', department: '', program: '', year: '', keyword: '', category: '', sort: 'newest' };
    setFilters(next);
    setSearchTerm('');
    router.push('/user/search');
  };

  const activeFilterCount = Object.entries(filters).filter(([k, v]) => v && !(k === 'sort' && v === 'newest')).length;
  const busy = isLoading || isFetching;

  return (
    <Layout>
      <DashboardShell sidebar={<Sidebar />} notificationsHref="/user/notifications" dashboardHref="/user">
        <DashboardHeader
          eyebrow="Repository"
          title="Browse Research"
          subtitle="Find approved manuscripts by title, author, keyword, program, and more."
        >
          <Link href="/user/bookmarks" className="rk-btn-secondary">
            <Bookmark size={16} aria-hidden /> My Collection
          </Link>
        </DashboardHeader>

        <form onSubmit={onSearch} className="rk-card mb-6 flex flex-col gap-2 p-2 sm:flex-row sm:items-center" role="search">
          <div className="relative min-w-0 flex-1">
            <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mutedSlate" aria-hidden />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by title, topic, or keyword…"
              aria-label="Search manuscripts"
              className="rk-input !border-0 !shadow-none focus:!ring-0 !pl-9"
            />
            {searchTerm && (
              <button type="button" aria-label="Clear search text" onClick={() => setSearchTerm('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-mutedSlate transition hover:text-ink">
                <X size={16} aria-hidden />
              </button>
            )}
          </div>
          <button type="submit" disabled={busy} className="rk-btn-primary shrink-0 disabled:opacity-60">
            {busy ? 'Searching…' : <><ArrowRight size={16} aria-hidden /> Search</>}
          </button>
        </form>

        <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          <aside className="rk-card p-4 lg:sticky lg:top-24" aria-label="Search filters">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowFilters((v) => !v)}
                aria-expanded={showFilters}
                className="inline-flex items-center gap-2 font-sans text-sm font-bold text-ink lg:pointer-events-none"
              >
                <SlidersHorizontal size={15} className="text-brandNavy" aria-hidden /> Filters
                {activeFilterCount > 0 && (
                  <span className="rounded-md bg-brandNavy px-1.5 py-0.5 text-[10px] font-bold text-white">{activeFilterCount}</span>
                )}
              </button>
              {(activeFilterCount > 0 || query) && (
                <button type="button" onClick={clearAll} className="rk-link !text-xs">Clear all</button>
              )}
            </div>

            <div className={`${showFilters ? 'mt-4 block' : 'mt-4 hidden lg:block'} space-y-3.5`}>
              <div>
                <label htmlFor="f-sort" className="rk-label">Sort</label>
                <select id="f-sort" value={filters.sort} onChange={(e) => updateFilter('sort', e.target.value)} className="rk-input">
                  {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
              {([
                ['author', 'Author', 'Author name'],
                ['department', 'Department', 'Department'],
                ['program', 'Program', 'Program'],
                ['year', 'Year', 'e.g. 2026'],
                ['keyword', 'Keyword', 'Keyword'],
                ['category', 'Category', 'Category'],
              ] as const).map(([key, label, placeholder]) => (
                <div key={key}>
                  <label htmlFor={`f-${key}`} className="rk-label">{label}</label>
                  <input id={`f-${key}`} value={(filters as any)[key]} onChange={(e) => updateFilter(key as any, e.target.value)} placeholder={placeholder} inputMode={key === 'year' ? 'numeric' : undefined} className="rk-input" />
                </div>
              ))}
            </div>
          </aside>

          <section className="min-w-0" aria-label="Search results">
            <div className="mb-4">
              <h2 className="font-sans text-[15px] font-bold text-ink">
                {query ? `Results for “${query}”` : 'Approved research'}
              </h2>
              <p className="mt-0.5 text-xs text-mutedSlate" aria-live="polite">
                {busy ? 'Searching the repository…' : `${count ?? manuscripts.length} manuscript${(count ?? manuscripts.length) === 1 ? '' : 's'} found`}
              </p>
            </div>

            {busy ? (
              <div className="space-y-3" role="status" aria-label="Loading results">
                <div className="rk-skeleton h-32 w-full" />
                <div className="rk-skeleton h-32 w-full" />
                <div className="rk-skeleton h-32 w-2/3" />
              </div>
            ) : isError ? (
              <Notice
                tone="error"
                title="Unable to load research."
                message="Check your connection or session, then try again."
                onRetry={() => void refetch()}
              />
            ) : manuscripts.length === 0 ? (
              <EmptyState
                title="No manuscripts found"
                description={query || activeFilterCount ? 'Try different keywords or clear some filters.' : 'No manuscripts have been approved for publication yet.'}
                action={(query || activeFilterCount > 0) ? (
                  <button type="button" onClick={clearAll} className="rk-btn-secondary rk-btn-sm">Clear search &amp; filters</button>
                ) : undefined}
              />
            ) : (
              <ul className="space-y-3">
                {manuscripts.map((m, i) => {
                  const id = m.manuscriptID ?? (m as any).id ?? i;
                  const authors = (m.authors ?? []).join(', ');
                  const meta = [m.department, m.program, m.year_completed].filter(Boolean).join(' · ');
                  return (
                    <li key={id} className="rk-card group p-4 transition hover:border-brandNavy-200 hover:shadow-rk-md sm:p-5">
                      <div className="flex gap-4">
                        <div className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brandNavy-50 text-brandNavy sm:flex" aria-hidden="true">
                          <FileText size={20} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
                            <h3 className="min-w-0 flex-1 font-sans text-[15px] font-bold leading-snug text-ink">
                              <button aria-haspopup="dialog" onClick={() => setSelected(String(id))} className="text-left transition group-hover:text-brandNavy hover:underline">
                                {m.title || 'Untitled Manuscript'}
                              </button>
                            </h3>
                            {m.year_completed && (
                              <span className="shrink-0 rounded-md bg-brandSurface px-2 py-0.5 text-xs font-semibold tabular-nums text-mutedSlate ring-1 ring-brandBorder">{m.year_completed}</span>
                            )}
                          </div>
                          {authors && <p className="mt-1 text-sm text-mutedSlate"><span className="text-mutedSlate/70">By </span><span className="text-ink/80">{authors}</span></p>}
                          {meta && <p className="mt-0.5 text-xs font-medium text-mutedSlate">{meta}</p>}
                          {m.description && <p className="mt-2.5 line-clamp-2 text-sm leading-6 text-mutedSlate">{m.description}</p>}
                          {(m.keywords?.length ?? 0) > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1.5">
                              {(m.keywords ?? []).slice(0, 5).map((kw) => (
                                <span key={kw} className="rounded-md bg-brandSurface px-2 py-0.5 text-[11px] font-semibold text-mutedSlate ring-1 ring-brandBorder">{kw}</span>
                              ))}
                            </div>
                          )}
                          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-brandBorder/70 pt-3">
                            <StatusBadge status="approved" label="Approved research" />
                            <RecordDetails title={m.title || 'Untitled Manuscript'} onOpen={() => setSelected(String(id))} />
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
        {active && <ManuscriptDrawer key={active} id={active} close={() => manuscriptID ? router.replace('/user/search') : setSelected(undefined)} />}
      </DashboardShell>
    </Layout>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={(
      <div className="flex min-h-screen items-center justify-center bg-brandSurface" role="status" aria-label="Loading research search">
        <div className="rk-skeleton h-10 w-64" />
      </div>
    )}>
      <BrowseResearchContent />
    </Suspense>
  );
}
