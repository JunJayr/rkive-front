'use client';

import Link from 'next/link';
import { useState } from 'react';
import ManuscriptDrawer from '@/components/common/ManuscriptDrawer';
import { ArrowRight, FileText, Search, Trash2 } from 'lucide-react';

import Sidebar from '@/components/common/Sidebar';
import { EmptyState, Notice } from '@/components/common/Feedback';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Panel from '@/components/common/workflow/Panel';
import Layout from '@/components/utils/Layout';
import { useGetBookmarksQuery, useRemoveBookmarkMutation } from '@/redux/features/authApiSlice';

export default function BookmarksPage() {
  const [selected, setSelected] = useState<string>();
  const { data = [], isLoading, isError, refetch } = useGetBookmarksQuery();
  const [removeBookmark, { isLoading: removing }] = useRemoveBookmarkMutation();

  const handleRemove = async (id: number) => {
    try {
      await removeBookmark(id).unwrap();
    } catch {
      // keep UI stable
    }
  };

  return (
    <Layout>
      <DashboardShell sidebar={<Sidebar />} notificationsHref="/user/notifications" dashboardHref="/user">
        <DashboardHeader
          eyebrow="Repository"
          title="My Collection"
          subtitle="Approved manuscripts you have saved for quick access."
        >
          <Link href="/user/search" className="rk-btn-primary">
            <Search size={16} aria-hidden /> Browse Research
          </Link>
        </DashboardHeader>

        <Panel padded={false}>
          {isLoading ? (
            <div className="space-y-3 px-5 py-5 sm:px-6" role="status" aria-label="Loading your collection">
              <div className="rk-skeleton h-14 w-full" />
              <div className="rk-skeleton h-14 w-full" />
              <div className="rk-skeleton h-14 w-2/3" />
            </div>
          ) : isError ? (
            <div className="px-5 py-5 sm:px-6">
              <Notice tone="error" title="Unable to load your collection." message="Please try again." onRetry={() => void refetch()} />
            </div>
          ) : data.length === 0 ? (
            <div className="px-5 py-5 sm:px-6">
              <EmptyState
                title="No saved manuscripts yet"
                description="Save a manuscript from its details drawer to find it here."
                action={
                  <Link href="/user/search" className="rk-btn-primary">
                    Browse Research <ArrowRight size={16} aria-hidden />
                  </Link>
                }
              />
            </div>
          ) : (
            <ul className="divide-y divide-brandBorder/70">
              {data.map((m: any) => {
                const meta = [(m.authors ?? []).join(', '), m.year_completed, m.department].filter(Boolean).join(' · ');
                return (
                  <li key={m.manuscriptID} className="group flex flex-col gap-3 px-5 py-4 transition hover:bg-brandSurface/70 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <button aria-haspopup="dialog" onClick={() => setSelected(String(m.manuscriptID))} className="flex min-w-0 items-start gap-3.5 text-left">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brandNavy-50 text-brandNavy">
                        <FileText size={18} aria-hidden />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-bold text-ink group-hover:text-brandNavy">{m.title}</span>
                        {meta && <span className="mt-0.5 block line-clamp-1 text-xs text-mutedSlate">{meta}</span>}
                        {m.category && (
                          <span className="mt-1.5 inline-block rounded-md bg-brandSurface px-1.5 py-0.5 text-[11px] font-semibold text-mutedSlate ring-1 ring-brandBorder">
                            {m.category}
                          </span>
                        )}
                      </span>
                    </button>
                    <div className="flex shrink-0 items-center gap-2 pl-[3.25rem] sm:pl-4">
                      <button aria-haspopup="dialog" onClick={() => setSelected(String(m.manuscriptID))} className="rk-btn-secondary rk-btn-sm">
                        Open <ArrowRight size={13} aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRemove(m.manuscriptID)}
                        disabled={removing}
                        className="rk-btn-danger-outline rk-btn-sm disabled:opacity-50"
                        aria-label={`Remove ${m.title} from collection`}
                      >
                        <Trash2 size={13} aria-hidden /> Remove
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
        {selected && <ManuscriptDrawer id={selected} close={() => setSelected(undefined)} />}
      </DashboardShell>
    </Layout>
  );
}
