'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck, Trash2, X } from 'lucide-react';
import { toast } from 'react-toastify';

import PaginationBar from '@/components/common/panel/PaginationBar';
import { ActionSpinner, EmptyState, Notice } from '@/components/common/Feedback';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Panel from '@/components/common/workflow/Panel';
import { formatDateTime, workflowErrorText } from '@/components/common/workflow/errors';
import {
  useClearNotificationsMutation,
  useDismissNotificationMutation,
  useGetNotificationPageQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  type NotificationItem,
} from '@/redux/features/authApiSlice';
import type { ReactNode } from 'react';

type StatusFilter = '' | 'unread' | 'read';

function dateGroup(createdAt?: string | null): string {
  if (!createdAt) return 'Earlier';
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return 'Earlier';
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (sameDay(date, today)) return 'Today';
  if (sameDay(date, yesterday)) return 'Yesterday';
  return date.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
}

export default function NotificationsPage({
  sidebar,
  notificationsHref,
  dashboardHref,
  eyebrow,
  subtitle,
  breadcrumbs,
  maxWidth = 'max-w-4xl',
}: {
  sidebar: ReactNode;
  notificationsHref: string;
  dashboardHref: string;
  eyebrow: string;
  subtitle: string;
  breadcrumbs?: ReactNode;
  maxWidth?: string;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<StatusFilter>('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [confirmClear, setConfirmClear] = useState(false);
  const { data, isLoading, isError, error, refetch } = useGetNotificationPageQuery({
    ...(status ? { status } : {}),
    page,
    page_size: pageSize,
  });
  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead, { isLoading: markingAll }] = useMarkAllNotificationsReadMutation();
  const [dismissNotification, { isLoading: dismissing }] = useDismissNotificationMutation();
  const [clearNotifications, { isLoading: clearing }] = useClearNotificationsMutation();
  const [errorText, setErrorText] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const groups = new Map<string, NotificationItem[]>();
    (data?.results ?? []).forEach((notification) => {
      const key = dateGroup(notification.created_at);
      const list = groups.get(key) ?? [];
      list.push(notification);
      groups.set(key, list);
    });
    return [...groups.entries()];
  }, [data]);

  const openNotification = async (notification: NotificationItem) => {
    setErrorText(null);
    if (!notification.is_read) {
      try { await markRead(notification.notification_id).unwrap(); } catch { /* navigation still proceeds */ }
    }
    if (notification.link && notification.link.startsWith('/')) router.push(notification.link);
  };

  const markOneRead = async (notification: NotificationItem) => {
    setErrorText(null);
    try {
      await markRead(notification.notification_id).unwrap();
      void refetch();
    } catch (err) {
      setErrorText(workflowErrorText(err));
    }
  };

  const dismissOne = async (notification: NotificationItem) => {
    setErrorText(null);
    try {
      await dismissNotification(notification.notification_id).unwrap();
      void refetch();
    } catch (err) {
      setErrorText(workflowErrorText(err));
    }
  };

  const markAll = async () => {
    setErrorText(null);
    try {
      const result = await markAllRead(undefined).unwrap();
      toast.success(result.updated ? `Marked ${result.updated} notification(s) as read.` : 'No unread notifications.');
      void refetch();
    } catch (err) {
      setErrorText(workflowErrorText(err));
    }
  };

  const clearAll = async () => {
    setErrorText(null);
    try {
      await clearNotifications(undefined).unwrap();
      toast.success('Notifications cleared.');
      setConfirmClear(false);
      setPage(1);
      void refetch();
    } catch (err) {
      setErrorText(workflowErrorText(err));
    }
  };

  const unreadCount = data?.unread_count ?? 0;
  const hasItems = (data?.count ?? 0) > 0;

  return (
    <DashboardShell sidebar={sidebar} notificationsHref={notificationsHref} dashboardHref={dashboardHref} maxWidth={maxWidth}>
      {breadcrumbs}
      <DashboardHeader
        eyebrow={eyebrow}
        title="Notifications"
        subtitle={subtitle}
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void markAll()}
            disabled={markingAll || unreadCount === 0}
            className="rk-btn-secondary rk-btn-sm inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <CheckCheck size={14} aria-hidden /> Mark all as read
          </button>
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            disabled={clearing || !hasItems}
            className="rk-btn-secondary rk-btn-sm inline-flex items-center gap-1.5 text-danger disabled:opacity-50"
          >
            <Trash2 size={14} aria-hidden /> Clear all
          </button>
        </div>
      </DashboardHeader>

      {confirmClear ? (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
          <p className="text-sm font-semibold text-ink">Clear all notifications?</p>
          <p className="mt-1 text-xs text-mutedSlate">This removes notifications from your list. It does not delete your academic records or workflow history.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => void clearAll()} disabled={clearing} className="rk-btn-primary rk-btn-sm inline-flex items-center gap-1.5 bg-danger hover:bg-danger/90 disabled:opacity-50">
              <Trash2 size={13} aria-hidden /> {clearing ? 'Clearing…' : 'Yes, clear notifications'}
            </button>
            <button type="button" onClick={() => setConfirmClear(false)} disabled={clearing} className="rk-btn-secondary rk-btn-sm">Cancel</button>
          </div>
        </div>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Notification filter">
        {([
          { key: '', label: 'All' },
          { key: 'unread', label: `Unread${data ? ` (${data.unread_count})` : ''}` },
          { key: 'read', label: 'Read' },
        ] as Array<{ key: StatusFilter; label: string }>).map((option) => (
          <button
            key={option.key || 'all'}
            type="button"
            aria-pressed={status === option.key}
            onClick={() => { setStatus(option.key); setPage(1); }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ring-1 transition ${
              status === option.key ? 'bg-brandNavy text-white ring-brandNavy' : 'bg-white text-ink ring-brandBorder hover:bg-brandSurface'
            }`}
          >
            <Bell size={12} aria-hidden /> {option.label}
          </button>
        ))}
      </div>

      {errorText ? (
        <div className="mb-4"><Notice tone="error" title="Notification action failed" message={errorText} /></div>
      ) : null}

      {isError ? (
        <Notice tone="error" title="Notifications could not be loaded." message={workflowErrorText(error)} onRetry={() => void refetch()} />
      ) : isLoading ? (
        <ActionSpinner label="Loading notifications" />
      ) : !data?.results.length ? (
        <EmptyState
          title={status === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          description={status === 'unread' ? 'You are all caught up. Unread notifications will appear here.' : 'Invitations, decisions, and schedule updates will appear here.'}
        />
      ) : (
        <Panel padded={false}>
          <div className="space-y-6 p-4 sm:p-5">
            {grouped.map(([group, items]) => (
              <section key={group} aria-label={group}>
                <h2 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-mutedSlate">{group}</h2>
                <ul className="divide-y divide-brandBorder/70 rounded-xl border border-brandBorder bg-white">
                  {items.map((notification) => (
                    <li key={notification.notification_id} className="flex items-start gap-3 px-4 py-3.5">
                      {!notification.is_read ? (
                        <span aria-hidden="true" className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brandGold" />
                      ) : (
                        <span aria-hidden="true" className="mt-1.5 h-2 w-2 shrink-0" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-ink">{notification.title}</span>
                          {!notification.is_read ? <span className="text-[11px] font-bold text-brandNavy">New</span> : null}
                          {notification.category ? <span className="rounded bg-brandSurface px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-mutedSlate ring-1 ring-brandBorder">{notification.category}</span> : null}
                        </span>
                        {notification.message ? <span className="mt-0.5 block text-xs leading-5 text-mutedSlate">{notification.message}</span> : null}
                        <span className="mt-0.5 block text-[11px] text-mutedSlate/80">{formatDateTime(notification.created_at)}</span>
                      </span>
                      <span className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
                        {!notification.is_read ? (
                          <button type="button" onClick={() => void markOneRead(notification)} className="rk-btn-secondary rk-btn-sm">Mark read</button>
                        ) : null}
                        {notification.link && notification.link.startsWith('/') ? (
                          <button type="button" onClick={() => void openNotification(notification)} className="rk-btn-primary rk-btn-sm">Open</button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => void dismissOne(notification)}
                          disabled={dismissing}
                          aria-label={`Dismiss notification: ${notification.title}`}
                          className="rk-btn-secondary rk-btn-sm inline-flex items-center gap-1 text-mutedSlate hover:text-danger"
                        >
                          <X size={13} aria-hidden /> Dismiss
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <PaginationBar
              page={data.page}
              totalPages={data.total_pages}
              total={data.count}
              pageSize={data.page_size}
              onPageChange={setPage}
              onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
              itemLabel="notifications"
            />
          </div>
        </Panel>
      )}
    </DashboardShell>
  );
}
