'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Bell, CalendarDays, CheckCheck, ChevronDown, LayoutDashboard, LogOut, Trash2, User, X } from 'lucide-react';
import { toast } from 'react-toastify';

import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { FACULTY_ROLES, ROLE_LABELS, normalizeRoles } from '@/constants/rbac';
import {
  useClearNotificationsMutation,
  useDismissNotificationMutation,
  useGetNotificationsQuery,
  useLogoutMutation,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useGetProfileQuery,
} from '@/redux/features/authApiSlice';
import { logout as setLogout } from '@/redux/features/authSlice';
import { formatDateTime } from './errors';

/**
 * Shared dashboard topbar: notification bell with live unread count and the
 * signed-in user's profile menu. Sticky on desktop; on mobile the sidebar's
 * fixed brand bar provides navigation instead.
 */
export default function Topbar({
  notificationsHref,
  dashboardHref,
}: {
  notificationsHref?: string;
  dashboardHref: string;
}) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { data: user } = useGetProfileQuery();
  const roles = useAppSelector(state => state.auth.roles);
  const active = normalizeRoles(roles);
  const roleLabels = ([...FACULTY_ROLES, 'admin', 'student'] as const)
    .filter(role => active.includes(role))
    .map(role => role === 'admin' ? 'Administrator' : ROLE_LABELS[role]);
  const { data: storedNotifications = [], isLoading: notificationsLoading } = useGetNotificationsQuery();
  const [markNotificationRead] = useMarkNotificationReadMutation();
  const [markAllNotificationsRead, { isLoading: markingAll }] = useMarkAllNotificationsReadMutation();
  const [dismissNotification] = useDismissNotificationMutation();
  const [clearNotifications, { isLoading: clearingAll }] = useClearNotificationsMutation({ fixedCacheKey: 'clear-notifications' });
  const notifications = clearingAll ? [] : storedNotifications;
  const [logoutMutation] = useLogoutMutation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen && !bellOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        setBellOpen(false);
      }
    };
    const onClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false);
      if (bellRef.current && !bellRef.current.contains(event.target as Node)) setBellOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [menuOpen, bellOpen]);

  const openNotification = async (notificationId: number, link: string, isRead: boolean) => {
    if (!isRead) {
      try { await markNotificationRead(notificationId).unwrap(); } catch { /* link still opens */ }
    }
    setBellOpen(false);
    if (link && link.startsWith('/')) router.push(link);
  };

  const dismissOne = async (notificationId: number) => {
    try {
      await dismissNotification(notificationId).unwrap();
    } catch {
      toast.error('Failed to dismiss notification.');
    }
  };

  const markAllRead = async () => {
    try {
      const result = await markAllNotificationsRead(undefined).unwrap();
      toast.success(result.updated ? `Marked ${result.updated} notification(s) as read.` : 'No unread notifications.');
    } catch {
      toast.error('Failed to mark notifications as read.');
    }
  };

  const clearAll = async () => {
    if (!notifications.length) return;
    try {
      await clearNotifications(undefined).unwrap();
      toast.success('Notifications cleared.');
    } catch {
      toast.error('Failed to clear notifications.');
    }
  };

  const unread = notifications.filter((n) => !n.is_read).length;
  const admin = dashboardHref === '/admin';
  const staff = admin || dashboardHref === '/faculty/dashboard';
  const fullName = `${user?.first_name ?? ''} ${user?.last_name ?? ''}`.trim() || (admin ? 'Administrator' : 'RKIVE user');
  // Panel members manage profile/signature in their workspace settings;
  // other roles use the shared profile page.
  const profileHref = dashboardHref.startsWith('/faculty')
    ? '/faculty/settings'
    : dashboardHref.startsWith('/panel') ? '/panel/settings' : '/profile';
  const initials = fullName
    .split(/\s+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'R';
  const allNotificationsHref = notificationsHref && notificationsHref.startsWith('/') ? notificationsHref : null;

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logoutMutation(undefined).unwrap();
      dispatch(setLogout());
      toast.success('Signed out');
      router.replace('/auth/login');
    } catch {
      toast.error('Failed to sign out.');
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className={`z-30 mb-6 flex items-center gap-2 sm:gap-3 md:sticky md:top-0 md:-mx-2 md:bg-brandSurface/90 md:px-2 md:py-3 md:backdrop-blur ${staff ? 'staff-topbar' : ''}`}>
      {staff && (
        <div className="flex items-center gap-2 text-xs font-medium text-slate-600 sm:text-sm">
          <CalendarDays size={16} aria-hidden />
          {new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
        </div>
      )}
      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <div className="relative" ref={bellRef}>
          <button
            type="button"
            onClick={() => { setBellOpen((open) => !open); setMenuOpen(false); }}
            aria-haspopup="menu"
            aria-expanded={bellOpen}
            aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-brandBorder bg-white text-brandNavy shadow-rk transition hover:bg-brandNavy-50"
          >
            <Bell size={18} />
            {unread > 0 ? (
              <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
                {unread > 9 ? '9+' : unread}
              </span>
            ) : null}
          </button>
          {bellOpen ? (
            <div
              role="menu"
              aria-label="Notifications"
              className="absolute right-0 z-40 mt-2 w-[min(24rem,90vw)] overflow-hidden rounded-2xl border border-brandBorder bg-white shadow-rk-lg"
            >
              <div className="flex items-center justify-between gap-3 border-b border-brandBorder px-4 py-3">
                <p className="text-sm font-bold text-ink">Notifications</p>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void markAllRead()}
                    disabled={markingAll || unread === 0}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold text-brandNavy transition hover:bg-brandNavy-50 disabled:opacity-40"
                    title="Mark all as read"
                  >
                    <CheckCheck size={13} aria-hidden /> Mark all read
                  </button>
                  <button
                    type="button"
                    onClick={() => void clearAll()}
                    disabled={clearingAll || notifications.length === 0}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold text-danger transition hover:bg-rose-50 disabled:opacity-40"
                    title="Clear notifications"
                  >
                    <Trash2 size={13} aria-hidden /> Clear
                  </button>
                </div>
              </div>
              <div className="max-h-80 overflow-y-auto">
                {notificationsLoading ? (
                  <p className="px-4 py-10 text-center text-xs text-mutedSlate">Loading notifications…</p>
                ) : notifications.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brandNavy-50 text-brandNavy ring-1 ring-brandNavy-100">
                      <Bell size={20} aria-hidden />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-ink">You&apos;re all caught up</p>
                      <p className="mt-1 text-xs leading-5 text-mutedSlate">No new notifications right now.</p>
                    </div>
                  </div>
                ) : (
                  <ul className="divide-y divide-brandBorder/70">
                    {notifications.slice(0, 8).map((notification) => (
                      <li key={notification.notification_id} className="relative flex items-start gap-2 px-4 py-3 transition hover:bg-brandSurface">
                        {!notification.is_read ? (
                          <span aria-hidden="true" className="absolute left-0 top-0 h-full w-[3px] bg-brandGold" />
                        ) : null}
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => void openNotification(notification.notification_id, notification.link, notification.is_read)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <span className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[13px] font-semibold text-ink">{notification.title}</span>
                            {!notification.is_read ? <span className="text-[11px] font-bold text-brandNavy">New</span> : null}
                          </span>
                          {notification.message ? (
                            <span className="mt-0.5 line-clamp-2 block text-xs leading-5 text-mutedSlate">{notification.message}</span>
                          ) : null}
                          <span className="mt-0.5 block text-[11px] text-mutedSlate/70">{formatDateTime(notification.created_at)}</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Dismiss notification: ${notification.title}`}
                          onClick={() => void dismissOne(notification.notification_id)}
                          className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-mutedSlate transition hover:bg-rose-50 hover:text-danger"
                        >
                          <X size={14} aria-hidden />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {allNotificationsHref ? (
                <Link href={allNotificationsHref} onClick={() => setBellOpen(false)} className="flex items-center justify-center gap-1.5 border-t border-brandBorder px-4 py-2.5 text-xs font-bold text-brandNavy transition hover:bg-brandNavy-50">
                  View all notifications <ArrowRight size={13} aria-hidden />
                </Link>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            aria-label={`Account menu for ${fullName}`}
            className="inline-flex items-center gap-2 rounded-lg border border-brandBorder bg-white py-1.5 pl-1.5 pr-2.5 shadow-rk transition hover:bg-brandNavy-50 sm:pr-3"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brandNavy text-[11px] font-bold text-white" aria-hidden="true">
              {initials}
            </span>
            <span className="hidden min-w-0 text-left sm:block">
              <span className="block max-w-44 truncate text-sm font-semibold leading-tight text-ink">{fullName}</span>
            </span>
            <ChevronDown size={15} className="shrink-0 text-mutedSlate" aria-hidden="true" />
          </button>

          {menuOpen && (
            <div role="menu" aria-label="Account" className="absolute right-0 z-40 mt-2 w-[min(20rem,90vw)] overflow-hidden rounded-2xl border border-brandBorder bg-white shadow-rk-lg">
              <div className="flex items-center gap-3 border-b border-brandBorder px-4 py-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brandNavy text-xs font-bold text-white ring-2 ring-brandGold/50" aria-hidden="true">
                  {initials}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink">{fullName}</p>
                  {user?.email ? <p className="truncate text-xs text-mutedSlate">{user.email}</p> : null}
                  {roleLabels.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      <span className="sr-only">Account roles: </span>
                      {roleLabels.map((label) => (
                        <span key={label} className="inline-flex items-center rounded-full bg-brandNavy-50 px-2 py-0.5 text-[10px] font-bold text-brandNavy ring-1 ring-inset ring-brandNavy-100">
                          {label}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="px-2 pb-2 pt-3">
                <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-mutedSlate">Navigation</p>
                <Link href={dashboardHref} role="menuitem" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-brandSurface">
                  <LayoutDashboard size={16} className="text-brandNavy" aria-hidden /> My Dashboard
                </Link>
                <Link href={profileHref} role="menuitem" onClick={() => setMenuOpen(false)} className="mt-0.5 flex items-center gap-2.5 rounded-lg bg-brandNavy-50 px-3 py-2 text-sm font-bold text-brandNavy ring-1 ring-inset ring-brandNavy-100 transition hover:bg-brandNavy-100/70">
                  <User size={16} className="text-brandNavy" aria-hidden /> My Profile
                </Link>
              </div>
              <div className="border-t border-brandBorder p-2">
                <button
                  type="button"
                  role="menuitem"
                  disabled={loggingOut}
                  onClick={() => void handleLogout()}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-semibold text-danger transition hover:bg-rose-50 disabled:opacity-50"
                >
                  <LogOut size={16} aria-hidden /> {loggingOut ? 'Signing out.' : 'Sign Out'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
