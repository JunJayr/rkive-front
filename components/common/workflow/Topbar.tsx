'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, ChevronDown, LayoutDashboard, LogOut, Search } from 'lucide-react';
import { toast } from 'react-toastify';

import { useAppDispatch } from '@/redux/hooks';
import {
  useGetNotificationsQuery,
  useLogoutMutation,
  useRetrieveUserQuery,
} from '@/redux/features/authApiSlice';
import { logout as setLogout } from '@/redux/features/authSlice';

/**
 * Shared dashboard topbar (visual reference): repository search, notification
 * bell with live unread count, and the signed-in user's profile menu.
 * Every control is functional: search navigates to /user/search?q=…, the
 * bell links to the role's notifications section, and the menu links to the
 * role dashboard or signs out.
 */
export default function Topbar({
  notificationsHref,
  dashboardHref,
}: {
  notificationsHref: string;
  dashboardHref: string;
}) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { data: user } = useRetrieveUserQuery();
  const { data: notifications = [] } = useGetNotificationsQuery();
  const [logoutMutation] = useLogoutMutation();
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const unread = notifications.filter((n) => !n.is_read).length;
  const fullName = `${user?.first_name ?? ''} ${user?.last_name ?? ''}`.trim() || user?.email || 'RKIVE user';
  const initials = fullName
    .split(/\s+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'R';

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    const q = query.trim();
    router.push(q ? `/user/search?q=${encodeURIComponent(q)}` : '/user/search');
  };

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
    <div className="mb-5 flex items-center gap-2 sm:gap-3">
      <form onSubmit={submitSearch} className="relative hidden min-w-0 flex-1 sm:block sm:max-w-md" role="search">
        <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search in RKIVE…"
          aria-label="Search the research repository"
          className="w-full rounded-full border border-brandBorder bg-white py-2.5 pl-10 pr-4 text-sm text-ink shadow-sm outline-none transition placeholder:text-slate-400 focus:border-brandNavy focus:ring-2 focus:ring-brandNavy/15"
        />
      </form>

      <Link
        href="/user/search"
        aria-label="Search the research repository"
        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-brandBorder bg-white text-brandNavy shadow-sm transition hover:bg-brandNavy-50 sm:hidden"
      >
        <Search size={18} />
      </Link>

      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <Link
          href={notificationsHref}
          aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
          className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-brandBorder bg-white text-brandNavy shadow-sm transition hover:bg-brandNavy-50"
        >
          <Bell size={18} />
          {unread > 0 ? (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
              {unread > 9 ? '9+' : unread}
            </span>
          ) : null}
        </Link>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="inline-flex items-center gap-2 rounded-full border border-brandBorder bg-white py-1.5 pl-1.5 pr-2.5 shadow-sm transition hover:bg-brandNavy-50 sm:pr-3"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brandNavy text-xs font-bold text-white" aria-hidden="true">
              {initials}
            </span>
            <span className="hidden max-w-32 truncate text-sm font-semibold text-ink md:block">{fullName}</span>
            <ChevronDown size={15} className="text-slate-400" aria-hidden="true" />
          </button>

          {menuOpen && (
            <>
              <button type="button" aria-label="Close profile menu" className="fixed inset-0 z-30 cursor-default" onClick={() => setMenuOpen(false)} />
              <div role="menu" className="absolute right-0 z-40 mt-2 w-60 overflow-hidden rounded-2xl border border-brandBorder bg-white shadow-xl">
                <div className="border-b border-brandBorder px-4 py-3">
                  <p className="truncate text-sm font-bold text-ink">{fullName}</p>
                  {user?.email ? <p className="truncate text-xs text-mutedSlate">{user.email}</p> : null}
                </div>
                <Link href={dashboardHref} role="menuitem" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-brandSurface">
                  <LayoutDashboard size={16} className="text-brandNavy" /> My dashboard
                </Link>
                <Link href={notificationsHref} role="menuitem" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-brandSurface">
                  <Bell size={16} className="text-brandNavy" /> Notifications{unread ? ` (${unread} unread)` : ''}
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  disabled={loggingOut}
                  onClick={() => void handleLogout()}
                  className="flex w-full items-center gap-2.5 border-t border-brandBorder px-4 py-2.5 text-left text-sm font-semibold text-danger transition hover:bg-rose-50 disabled:opacity-50"
                >
                  <LogOut size={16} /> {loggingOut ? 'Signing out…' : 'Sign out'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
