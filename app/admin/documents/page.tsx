'use client';

import { BookOpen, FileText, FolderOpen, Info } from 'lucide-react';

import Sidebar from '@/components/common/admin/Sidebar';
import { EmptyState, Notice } from '@/components/common/Feedback';
import StatCard from '@/components/common/workflow/StatCard';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Panel from '@/components/common/workflow/Panel';
import { useListFilesQuery, useGetDocumentCountQuery } from '@/redux/features/authApiSlice';

export default function AdminDocumentsPage() {
  const { data, isLoading, isError, refetch } = useListFilesQuery();
  const { data: counts } = useGetDocumentCountQuery();

  return (
    <DashboardShell sidebar={<Sidebar />} notificationsHref="/admin#notifications" dashboardHref="/admin" maxWidth="max-w-6xl">
      <DashboardHeader
        eyebrow="Administration"
        title="Documents"
        subtitle="Overview of generated documents and manuscript files stored by the system."
      />

      <section className="mb-6 grid gap-4 sm:grid-cols-2" aria-label="Document totals">
        <StatCard label="Generated documents" value={counts?.generated_documents_count ?? '—'} icon={FileText} tone="navy" detail="Stored generated files" />
        <StatCard label="Manuscript files" value={counts?.manuscripts_count ?? '—'} icon={BookOpen} tone="gold" detail="Stored manuscript uploads" />
      </section>

      <Panel
        title={
          <span className="flex items-center gap-2">
            <FolderOpen size={16} className="text-brandNavy" aria-hidden /> Stored files
          </span>
        }
      >
        {isLoading ? (
          <div className="grid gap-6 lg:grid-cols-2" role="status" aria-label="Loading stored files">
            <div className="rk-skeleton h-40 w-full" />
            <div className="rk-skeleton h-40 w-full" />
          </div>
        ) : isError ? (
          <Notice tone="error" title="Unable to load the file list." onRetry={() => void refetch()} />
        ) : (
          <>
            <div className="grid gap-6 lg:grid-cols-2">
              <section aria-label="Generated documents">
                <h3 className="mb-3 font-sans text-[13px] font-bold text-ink">Generated documents</h3>
                {(data?.generated_documents_files || []).length ? (
                  <ul className="rk-scroll max-h-80 space-y-1.5 overflow-y-auto pr-1">
                    {(data?.generated_documents_files || []).map((f: string) => (
                      <li key={f} className="truncate rounded-lg border border-brandBorder bg-brandSurface/60 px-3 py-2 font-mono text-xs text-ink/80" title={f}>{f}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-mutedSlate">No files found.</p>
                )}
              </section>
              <section aria-label="Manuscripts">
                <h3 className="mb-3 font-sans text-[13px] font-bold text-ink">Manuscripts</h3>
                {(data?.manuscripts_files || []).length ? (
                  <ul className="rk-scroll max-h-80 space-y-1.5 overflow-y-auto pr-1">
                    {(data?.manuscripts_files || []).map((f: string) => (
                      <li key={f} className="truncate rounded-lg border border-brandBorder bg-brandSurface/60 px-3 py-2 font-mono text-xs text-ink/80" title={f}>{f}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-mutedSlate">No files found.</p>
                )}
              </section>
            </div>

            <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-brandNavy-100 bg-brandNavy-50/60 px-4 py-3 text-xs leading-5 text-brandNavy">
              <Info size={15} className="mt-0.5 shrink-0" aria-hidden />
              <span>
                For manuscript review and repository publication decisions, use <strong>Manuscript Review</strong>.
                Direct file access should remain protected by server-side permission checks.
              </span>
            </div>
          </>
        )}
      </Panel>

      {!isLoading && !isError && !(data?.generated_documents_files?.length) && !(data?.manuscripts_files?.length) ? (
        <div className="mt-6">
          <EmptyState title="No stored files yet" description="Generated documents and manuscript uploads will be listed here once they exist." />
        </div>
      ) : null}
    </DashboardShell>
  );
}
