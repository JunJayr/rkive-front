'use client';

import { useRouter } from 'next/navigation';
import { FiBell, FiCheck } from 'react-icons/fi';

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
    <section aria-label="Notifications" className="rk-card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-bold text-brandNavy">
          <FiBell /> Notifications
          {unread > 0 ? (
            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">{unread} unread</span>
          ) : null}
        </h3>
        <button type="button" onClick={() => void refetch()} className="text-xs font-bold text-[#142F63] hover:underline">
          Refresh
        </button>
      </div>

      {isLoading ? (
        <div className="mt-4"><ActionSpinner label="Loading notifications" /></div>
      ) : isError ? (
        <div className="mt-4">
          <Notice tone="error" title="Notifications could not be loaded." message={workflowErrorText(error)} onRetry={() => void refetch()} />
        </div>
      ) : visible.length === 0 ? (
        <div className="mt-4">
          <EmptyState title="No notifications" description="Registration decisions, panel invitations, endorsements, recommendations, Dean decisions, and schedule changes will appear here." />
        </div>
      ) : (
        <ul className="mt-4 space-y-2">
          {visible.map((notification) => (
            <li
              key={notification.notification_id}
              className={`flex items-start justify-between gap-3 rounded-xl border p-3 ${notification.is_read ? 'border-slate-100 bg-brandSurface' : 'border-blue-100 bg-blue-50/60'}`}
            >
              <button
                type="button"
                onClick={() => void open(notification.notification_id, notification.link, notification.is_read)}
                className="min-w-0 flex-1 text-left"
              >
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-ink">{notification.title}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-500 ring-1 ring-slate-200">
                    {notification.category.replace(/_/g, ' ')}
                  </span>
                  {!notification.is_read ? <span className="text-[11px] font-bold text-blue-700">New</span> : null}
                </span>
                {notification.message ? <span className="mt-1 block text-xs leading-5 text-mutedSlate">{notification.message}</span> : null}
                <span className="mt-1 block text-[11px] text-slate-400">{formatDateTime(notification.created_at)}</span>
              </button>
              {!notification.is_read && (
                <button
                  type="button"
                  disabled={marking}
                  onClick={() => void open(notification.notification_id, '', false)}
                  aria-label={`Mark “${notification.title}” as read`}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <FiCheck size={13} /> Read
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
