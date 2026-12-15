'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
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
 * Shared dashboard topbar: repository search, notification bell with live
 * unread count, and the signed-in user's profile menu. Sticky on desktop;
 * on mobile the sidebar's fixed brand bar provides navigation instead.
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
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    const onClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [menuOpen]);

  const unread = notifications.filter((n) => !n.is_read).length;
  const fullName = `${user?.first_name ?? ''} ${user?.last_name ?? ''}`.trim() || user?.email || 'RKIVE user';
  const initials = fullName
    .split(/\s+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'R';

  // Repository search lives in the student workspace, which Panel accounts
  // may also enter; other roles stay within their own workspace.
  const searchPath = dashboardHref.startsWith('/user') || dashboardHref.startsWith('/panel')
    ? '/user/search'
    : dashboardHref;

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    const q = query.trim();
    router.push(q ? `${searchPath}?q=${encodeURIComponent(q)}` : searchPath);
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
    <div className="z-30 mb-6 flex items-center gap-2 sm:gap-3 md:sticky md:top-0 md:-mx-2 md:bg-brandSurface/90 md:px-2 md:py-3 md:backdrop-blur">
      <form onSubmit={submitSearch} className="relative hidden min-w-0 flex-1 sm:block sm:max-w-md" role="search">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mutedSlate" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search the research repository…"
          aria-label="Search the research repository"
          className="rk-input !rounded-lg !pl-9 shadow-rk"
        />
      </form>

      <Link
        href={searchPath}
        aria-label="Search the research repository"
        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-brandBorder bg-white text-brandNavy shadow-rk transition hover:bg-brandNavy-50 sm:hidden"
      >
        <Search size={18} />
      </Link>

      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <Link
          href={notificationsHref}
          aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
          className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-brandBorder bg-white text-brandNavy shadow-rk transition hover:bg-brandNavy-50"
        >
          <Bell size={18} />
          {unread > 0 ? (
            <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
              {unread > 9 ? '9+' : unread}
            </span>
          ) : null}
        </Link>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="inline-flex items-center gap-2 rounded-lg border border-brandBorder bg-white py-1.5 pl-1.5 pr-2.5 shadow-rk transition hover:bg-brandNavy-50 sm:pr-3"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brandNavy text-[11px] font-bold text-white" aria-hidden="true">
              {initials}
            </span>
            <span className="hidden max-w-36 truncate text-sm font-semibold text-ink md:block">{fullName}</span>
            <ChevronDown size={15} className="text-mutedSlate" aria-hidden="true" />
          </button>

          {menuOpen && (
            <div role="menu" className="absolute right-0 z-40 mt-2 w-60 overflow-hidden rounded-xl border border-brandBorder bg-white shadow-rk-lg">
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
          )}
        </div>
      </div>
    </div>
  );
}
