'use client';

import { RefreshCw } from 'lucide-react';

import Sidebar from '@/components/common/superadmin/Sidebar';
import { EmptyState, Notice } from '@/components/common/Feedback';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import DataTable from '@/components/common/workflow/DataTable';
import Panel from '@/components/common/workflow/Panel';
import { useGetAuditLogsQuery } from '@/redux/features/authApiSlice';

export default function SuperadminAuditLogsPage() {
  const { data: logs, isLoading, isFetching, refetch, error } = useGetAuditLogsQuery({ limit: 300 });

  return (
    <DashboardShell sidebar={<Sidebar />} notificationsHref="/superadmin#notifications" dashboardHref="/superadmin">
      <DashboardHeader
        eyebrow="System owner"
        title="Security & Audit Logs"
        subtitle="Full system visibility for Superadmin: permission changes, account and panel changes, academic decision events, and administrative activities."
      >
        <button type="button" onClick={() => void refetch()} className="rk-btn-secondary">
          <RefreshCw size={15} className={isFetching ? 'animate-spin' : ''} aria-hidden /> Refresh
        </button>
      </DashboardHeader>

      {error ? (
        <Notice tone="error" title="Unable to load audit logs." onRetry={() => void refetch()} />
      ) : isLoading ? (
        <div className="space-y-3" role="status" aria-label="Loading audit logs">
          <div className="rk-skeleton h-12 w-full" />
          <div className="rk-skeleton h-12 w-full" />
          <div className="rk-skeleton h-12 w-2/3" />
        </div>
      ) : !logs?.length ? (
        <EmptyState title="No audit events recorded yet" description="Security and administrative events will appear here as they are recorded." />
      ) : (
        <Panel padded={false} title={`Audit events (${logs.length})`} description="Most recent first, as returned by the audit endpoint.">
          <div className="p-5 sm:p-6">
            <DataTable headers={['Time', 'Actor', 'Action', 'Target', 'Summary']} caption="Security and audit logs">
              {logs.map((log: any) => (
                <tr key={log.logID} className="align-top">
                  <td className="whitespace-nowrap text-xs tabular-nums text-mutedSlate">{log.created_at ? new Date(log.created_at).toLocaleString() : '—'}</td>
                  <td className="text-[13px] font-medium text-ink">{log.actor_email || 'system'}</td>
                  <td><span className="rk-badge !bg-brandNavy !text-white !ring-brandNavy">{log.action}</span></td>
                  <td className="text-xs text-mutedSlate">{log.target_type ? `${log.target_type}${log.target_id ? ` #${log.target_id}` : ''}` : '—'}</td>
                  <td className="text-[13px] text-ink/80">
                    <div>{log.summary || '—'}</div>
                    {log.metadata?.exceptional ? (
                      <div className="mt-1 text-[11px] font-semibold text-[#7c4a08]">Exceptional / audited intervention</div>
                    ) : null}
                  </td>
                </tr>
              ))}
            </DataTable>
          </div>
        </Panel>
      )}
    </DashboardShell>
  );
}
