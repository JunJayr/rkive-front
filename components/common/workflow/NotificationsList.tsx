'use client';

import { useRouter } from 'next/navigation';
import { Bell, Check, RefreshCw } from 'lucide-react';

import { ActionSpinner, EmptyState, Notice } from '@/components/common/Feedback';
import {
  useGetNotificationsQuery,
  useMarkNotificationReadMutation,
} from '@/redux/features/authApiSlice';
import { formatDateTime, workflowErrorText } from './errors';

/**
 * Notifications from GET /notifications/. Backend links point at the relevant
 * workspace (registration, panel, department head, defense application…).
 */
export default function NotificationsList({ limit = 8 }: { limit?: number }) {
  const router = useRouter();
  const { data: notifications = [], isLoading, isError, error, refetch } = useGetNotificationsQuery();
  const [markRead, { isLoading: marking }] = useMarkNotificationReadMutation();

  const visible = notifications.slice(0, limit);
  const unread = notifications.filter((n) => !n.is_read).length;

  const open = async (notificationId: number, link: string, isRead: boolean) => {
    if (!isRead) {
      try { await markRead(notificationId).unwrap(); } catch { /* link still opens */ }
    }
    if (link && link.startsWith('/')) router.push(link);
  };

  return (
    <section aria-label="Notifications" className="rk-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brandBorder px-5 py-4 sm:px-6">
        <h3 className="flex items-center gap-2 font-sans text-[15px] font-bold text-ink">
          <Bell size={16} className="text-brandNavy" aria-hidden /> Notifications
          {unread > 0 ? (
            <span className="rounded-md bg-danger/10 px-1.5 py-0.5 text-[11px] font-bold text-[#9c2b2b]">{unread} unread</span>
          ) : null}
        </h3>
        <button type="button" onClick={() => void refetch()} className="rk-link inline-flex items-center gap-1.5 !text-xs">
          <RefreshCw size={12} aria-hidden /> Refresh
        </button>
      </div>

      <div className="px-5 py-4 sm:px-6">
        {isLoading ? (
          <ActionSpinner label="Loading notifications" />
        ) : isError ? (
          <Notice tone="error" title="Notifications could not be loaded." message={workflowErrorText(error)} onRetry={() => void refetch()} />
        ) : visible.length === 0 ? (
          <EmptyState title="No notifications" description="Registration decisions, panel invitations, endorsements, recommendations, Dean decisions, and schedule changes will appear here." />
        ) : (
          <ul className="divide-y divide-brandBorder/70">
            {visible.map((notification) => (
              <li
                key={notification.notification_id}
                className={`relative flex items-start justify-between gap-3 py-3.5 pl-3 ${!notification.is_read ? 'before:absolute before:left-0 before:top-3.5 before:h-[calc(100%-1.75rem)] before:w-[3px] before:rounded-full before:bg-brandGold' : ''}`}
              >
                <button
                  type="button"
                  onClick={() => void open(notification.notification_id, notification.link, notification.is_read)}
                  className="min-w-0 flex-1 text-left"
                >
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-ink">{notification.title}</span>
                    <span className="rounded-md bg-brandSurface px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-mutedSlate ring-1 ring-brandBorder">
                      {notification.category.replace(/_/g, ' ')}
                    </span>
                    {!notification.is_read ? <span className="text-[11px] font-bold text-brandNavy">New</span> : null}
                  </span>
                  {notification.message ? <span className="mt-1 block text-xs leading-5 text-mutedSlate">{notification.message}</span> : null}
                  <span className="mt-1 block text-[11px] text-mutedSlate/70">{formatDateTime(notification.created_at)}</span>
                </button>
                {!notification.is_read && (
                  <button
                    type="button"
                    disabled={marking}
                    onClick={() => void open(notification.notification_id, '', false)}
                    aria-label={`Mark “${notification.title}” as read`}
                    className="rk-btn-secondary rk-btn-sm shrink-0 gap-1.5 disabled:opacity-50"
                  >
                    <Check size={13} aria-hidden /> Read
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
