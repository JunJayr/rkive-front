'use client';

import Link from 'next/link';
import { useState } from 'react';
import PeriodFilter from '@/components/common/workflow/PeriodFilter';
import {
  ArrowRight, BookOpen, ChartNoAxesColumn, CheckCircle2, FileClock,
  History, RefreshCw, Users, UsersRound,
} from 'lucide-react';

import Sidebar from '@/components/common/admin/Sidebar';
import { Notice, RouteSkeleton } from '@/components/common/Feedback';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import {
  useGetAuditLogsQuery, useGetDocumentCountQuery, useListUsersQuery,
} from '@/redux/features/authApiSlice';

const panel = 'min-w-0 rounded-2xl border border-slate-200 bg-white shadow-sm';

export default function AdminDashboard() {
  const [period, setPeriod] = useState('');
  const counts = useGetDocumentCountQuery(period || undefined);
  const users = useListUsersQuery();
  const activity = useGetAuditLogsQuery({ limit: 4 });
  const busy = counts.isFetching || users.isFetching || activity.isFetching;
  const totals = counts.currentData;
  const metrics = [
    { label: 'Total accounts', value: users.data?.length, icon: Users, color: 'bg-blue-50 text-blue-700' },
    { label: 'Research groups', value: totals?.research_groups, icon: UsersRound, color: 'bg-teal-50 text-teal-700' },
    { label: 'Pending reviews', value: totals?.pending_reviews, icon: FileClock, color: 'bg-amber-50 text-amber-700' },
    { label: 'Final defenses', value: totals?.completed_defenses, icon: CheckCircle2, color: 'bg-emerald-50 text-emerald-700' },
    { label: 'Published manuscripts', value: totals?.published_manuscripts, icon: BookOpen, color: 'bg-violet-50 text-violet-700' },
  ];
  const stages = totals?.stages;
  const rows = [
    { label: 'Panel nomination', count: stages?.panel_nomination },
    { label: 'Concept defense', count: stages?.concept },
    { label: 'Proposal defense', count: stages?.proposal },
    { label: 'Final defense', count: stages?.final_defense },
    { label: 'Manuscript', count: stages?.manuscript },
  ].filter((row): row is { label: string; count: number } => typeof row.count === 'number');
  const largest = Math.max(0, ...rows.map(row => row.count));

  function refresh() {
    void counts.refetch();
    void users.refetch();
    void activity.refetch();
  }

  return (
    <DashboardShell sidebar={<Sidebar />} notificationsHref="/admin#notifications" dashboardHref="/admin">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-[30px] font-bold leading-tight tracking-tight text-[#102747] sm:text-[36px]">
            Admin dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">Research activity and account overview</p>
        </div>
        <div className="flex max-w-full flex-wrap gap-2.5">
          <PeriodFilter value={period} change={setPeriod} />
          <button type="button" onClick={refresh} disabled={busy}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium shadow-sm hover:bg-slate-50 disabled:opacity-60">
            <RefreshCw size={15} className={busy ? 'animate-spin' : ''} aria-hidden /> Refresh
          </button>
          <Link href="/admin/users" className="inline-flex h-10 items-center gap-2 rounded-lg bg-brandNavy px-4 text-sm font-semibold text-white shadow-sm hover:bg-brandNavy-600">
            Manage accounts <ArrowRight size={15} aria-hidden />
          </Link>
        </div>
      </header>

      {period && <p className="mb-4 text-xs text-mutedSlate">Research totals reflect submissions in the selected period. Accounts and recent activity cover all dates.</p>}
      {(counts.isError || users.isError) && (
        <div className="mb-4">
          <Notice tone="error" title="Some totals couldn’t be updated."
            message="Available figures may be out of date." onRetry={refresh} />
        </div>
      )}
      {counts.isLoading || users.isLoading ? (
        <RouteSkeleton cards={5} label="Loading dashboard" />
      ) : (
        <section className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:gap-4" aria-label="Overview">
          {metrics.map(({ label, value, icon: Icon, color }) => (
            <div key={label} className={`${panel} p-4 last:col-span-2 sm:last:col-span-1 xl:p-5`}>
              <div className="flex items-center justify-between gap-1">
                <p className="text-[28px] font-semibold leading-tight tracking-tight tabular-nums xl:text-[32px]">
                  {value?.toLocaleString() ?? '—'}
                </p>
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${color}`}>
                  <Icon size={19} aria-hidden />
                </span>
              </div>
              <p className="mt-3 text-[13px] font-medium text-slate-600 xl:text-sm">{label}</p>
            </div>
          ))}
        </section>
      )}

      <div className="grid gap-5 pb-6 xl:grid-cols-[1.3fr_1fr]">
        <section className={`${panel} flex flex-col p-5 sm:p-6`} aria-labelledby="stage-title">
          <h2 className="flex items-center gap-2.5 text-lg font-semibold" id="stage-title">
            <ChartNoAxesColumn className="text-brandNavy" size={20} aria-hidden /> Research by stage
          </h2>
          <p className="mt-1 text-[13px] text-slate-500">Number of records at each stage</p>
          {counts.isLoading ? <div className="rk-skeleton mt-6 h-48" /> : rows.length ? (
            <ul className="mt-6 flex flex-1 flex-col justify-evenly gap-5">
              {rows.map(({ label, count }) => (
                <li key={label}>
                  <div className="mb-2 flex justify-between gap-2 text-sm">
                    <span className="font-medium text-slate-700">{label}</span>
                    <span className="font-semibold tabular-nums">{count.toLocaleString()}</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                    <div className="h-full rounded-full bg-[#285492] transition-[width] duration-300"
                      style={{ width: `${largest ? count / largest * 100 : 0}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="my-auto py-8 text-sm text-slate-600">Stage counts are unavailable.</p>}
          {rows.length > 0 && largest === 0 && (
            <p className="mt-5 text-xs text-slate-500">No defense or manuscript records yet.</p>
          )}
        </section>

        <section className={`${panel} p-5 sm:p-6`} aria-labelledby="activity-title">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2.5 text-lg font-semibold" id="activity-title">
              <History size={20} className="text-brandNavy" aria-hidden /> Recent activity
            </h2>
            <Link href="/admin/audit-logs" className="inline-flex items-center gap-1 text-[13px] font-semibold text-brandNavy hover:underline">
              Audit logs <ArrowRight size={14} aria-hidden />
            </Link>
          </div>
          {activity.isLoading ? <div className="rk-skeleton mt-6 h-48" /> : activity.isError ? (
            <div className="mt-5">
              <Notice tone="error" title="Activity couldn’t be loaded." message="Try fetching the latest events again." onRetry={() => void activity.refetch()} />
            </div>
          ) : activity.data?.length ? (
            <ol className="mt-5">
              {activity.data.map((log, index) => (
                <li key={log.logID} className="relative pb-5 pl-6 last:pb-0 before:absolute before:bottom-0 before:left-[4px] before:top-2 before:w-px before:bg-slate-200 last:before:hidden">
                  <span aria-hidden className={`absolute left-0 top-1.5 h-[9px] w-[9px] rounded-full ring-4 ring-white ${index === 0 ? 'bg-brandGold' : 'bg-slate-300'}`} />
                  <p className="line-clamp-2 break-words text-sm font-medium leading-5">
                    {log.summary || log.action.replace(/[._]/g, ' ')}
                  </p>
                  <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs text-slate-500">
                    <span className="truncate">{log.actor_email || 'System'}</span>
                    {log.created_at && <time dateTime={log.created_at}>
                      {new Date(log.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                    </time>}
                  </div>
                </li>
              ))}
            </ol>
          ) : <p className="mt-6 text-sm text-slate-600">Account changes and research updates will appear here.</p>}
        </section>
      </div>
    </DashboardShell>
  );
}
