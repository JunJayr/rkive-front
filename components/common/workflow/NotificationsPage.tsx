'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Bell, CheckCheck, Trash2, X } from 'lucide-react';
import { toast } from 'react-toastify';

import PaginationBar from '@/components/common/panel/PaginationBar';
import { RouteSkeleton, Notice } from '@/components/common/Feedback';
import Spinner from '../Spinner';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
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
  subtitle,
}: {
  sidebar: ReactNode;
  notificationsHref: string;
  dashboardHref: string;
  eyebrow?: string;
  subtitle?: string;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<StatusFilter>('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const { data: pageData, isLoading, isError, error, refetch } = useGetNotificationPageQuery({
    ...(status ? { status } : {}),
    page,
    page_size: pageSize,
  });
  // Lightweight count-only queries keep the filter pill totals stable while a
  // status filter is active (the paginated response's `count` is filtered).
  const { data: allCountData } = useGetNotificationPageQuery({ page: 1, page_size: 1 });
  const { data: unreadCountData } = useGetNotificationPageQuery({ status: 'unread', page: 1, page_size: 1 });
  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead, { isLoading: markingAll }] = useMarkAllNotificationsReadMutation();
  const [dismissNotification, { isLoading: dismissing }] = useDismissNotificationMutation();
  const [clearNotifications, { isLoading: clearing }] = useClearNotificationsMutation({ fixedCacheKey: 'clear-notifications' });
  const data = clearing ? undefined : pageData;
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
      setPage(1);
    } catch (err) {
      setErrorText(workflowErrorText(err));
    }
  };

  const unreadCount = data?.unread_count ?? 0;
  const hasItems = (data?.count ?? 0) > 0;
  const totalAll = clearing ? 0 : (allCountData?.count ?? (status === '' ? data?.count : undefined));
  const totalUnread = clearing ? 0 : (unreadCountData?.count ?? data?.unread_count ?? 0);
  const totalRead = typeof totalAll === 'number' ? Math.max(totalAll - totalUnread, 0) : undefined;
  const filterOptions: Array<{ key: StatusFilter; label: string; count?: number }> = [
    { key: '', label: 'All', count: totalAll },
    { key: 'unread', label: 'Unread', count: totalUnread },
    { key: 'read', label: 'Read', count: totalRead },
  ];
  const emptyTitle = status === 'unread' ? 'No unread notifications' : status === 'read' ? 'No read notifications' : 'No notifications yet';
  const emptyDescription = status === 'unread'
    ? 'You are all caught up. New unread notifications will appear here.'
    : status === 'read'
      ? 'Notifications you have read will appear here.'
      : 'Invitations, decisions, and schedule updates will appear here once activity begins.';

  return (
    <DashboardShell sidebar={sidebar} notificationsHref={notificationsHref} dashboardHref={dashboardHref}>
      <DashboardHeader
        title="Notifications"
        subtitle={subtitle || 'Stay updated on approvals, invitations, schedules, and other activity related to your account.'}
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void markAll()}
            disabled={markingAll || unreadCount === 0}
            className="rk-btn-secondary rk-btn-sm inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            {markingAll ? <Spinner sm /> : <CheckCheck size={14} aria-hidden />} Mark all as read
          </button>
          <button
            type="button"
            onClick={() => void clearAll()}
            disabled={clearing || !hasItems}
            className="rk-btn-secondary rk-btn-sm inline-flex items-center gap-1.5 text-danger disabled:opacity-50"
          >
            {clearing ? <Spinner sm /> : <Trash2 size={14} aria-hidden />} Clear all
          </button>
        </div>
      </DashboardHeader>

      <div className="mb-5 flex flex-wrap items-center gap-2" role="group" aria-label="Notification filter">
        {filterOptions.map((option) => {
          const active = status === option.key;
          return (
            <button
              key={option.key || 'all'}
              type="button"
              aria-pressed={active}
              onClick={() => { setStatus(option.key); setPage(1); }}
              className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold ring-1 transition ${
                active
                  ? 'bg-brandNavy text-white ring-brandNavy shadow-sm'
                  : 'bg-white text-ink ring-brandBorder hover:border-brandNavy-200 hover:bg-brandNavy-50'
              }`}
            >
              <span>{option.label}</span>
              {typeof option.count === 'number' ? (
                <span
                  className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] leading-none ${
                    active ? 'bg-white/20 text-white' : 'bg-brandSurface text-mutedSlate ring-1 ring-inset ring-brandBorder'
                  }`}
                >
                  {option.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {errorText ? (
        <div className="mb-4"><Notice tone="error" title="Notification action failed" message={errorText} /></div>
      ) : null}

      {isError ? (
        <Notice tone="error" title="Notifications could not be loaded." message={workflowErrorText(error)} onRetry={() => void refetch()} />
      ) : isLoading ? (
        <RouteSkeleton compact cards={0} label="Loading notifications" />
      ) : !data?.results.length ? (
        <div className="flex min-h-[360px] flex-col items-center justify-center gap-4 rounded-2xl border border-brandBorder bg-white px-6 py-14 text-center shadow-rk">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brandNavy-50 text-brandNavy ring-1 ring-brandNavy-100">
            <Bell size={26} aria-hidden />
          </span>
          <div className="max-w-md">
            <h2 className="font-serif text-2xl font-bold text-brandNavy">{emptyTitle}</h2>
            <p className="mt-2 text-sm leading-6 text-mutedSlate">{emptyDescription}</p>
          </div>
          <Link href={dashboardHref} className="rk-btn-primary mt-1">
            <ArrowLeft size={15} aria-hidden /> Return to Dashboard
          </Link>
        </div>
      ) : (
        <div className="rounded-2xl border border-brandBorder bg-white p-4 shadow-rk sm:p-6">
          <div className="space-y-6">
            {grouped.map(([group, items]) => (
              <section key={group} aria-label={group}>
                <div className="mb-2.5 flex items-center gap-3">
                  <h2 className="text-[11px] font-bold uppercase tracking-wide text-mutedSlate">{group}</h2>
                  <span aria-hidden="true" className="h-px flex-1 bg-brandBorder" />
                </div>
                <ul className="divide-y divide-brandBorder/70 rounded-xl border border-brandBorder bg-white">
                  {items.map((notification) => (
                    <li key={notification.notification_id} className="flex items-start gap-3 px-4 py-4 transition hover:bg-brandSurface/40">
                      {!notification.is_read ? (
                        <span aria-hidden="true" className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brandGold" />
                      ) : (
                        <span aria-hidden="true" className="mt-1.5 h-2 w-2 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-ink">{notification.title}</span>
                              {!notification.is_read ? <span className="text-[11px] font-bold text-brandNavy">New</span> : null}
                              {notification.category ? <span className="rounded bg-brandSurface px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-mutedSlate ring-1 ring-brandBorder">{notification.category}</span> : null}
                            </span>
                            {notification.message ? <span className="mt-0.5 block text-xs leading-5 text-mutedSlate">{notification.message}</span> : null}
                            <span className="mt-0.5 block text-[11px] text-mutedSlate/80">{formatDateTime(notification.created_at)}</span>
                          </div>
                          <span className="flex shrink-0 flex-wrap items-center gap-1.5">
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
                        </div>
                      </div>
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
        </div>
      )}
    </DashboardShell>
  );
}
