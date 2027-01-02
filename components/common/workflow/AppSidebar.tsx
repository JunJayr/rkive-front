'use client';

import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, ChevronDown, ChevronLeft, ChevronRight, Lock, Menu, X } from 'lucide-react';


export interface SidebarItem {
  name: string;
  badge?: ReactNode;
  href: string;
  icon: ComponentType<{ size?: number; className?: string; 'aria-hidden'?: boolean }>;
  /** Match only the exact pathname (sample: dashboard root). */
  exact?: boolean;
  related?: string[];
  /** Rendered as a locked, non-navigable item (workflow gate not yet met). */
  locked?: boolean;
  lockedHint?: string;
}

export interface SidebarSection {
  label?: string;
  collapsible?: boolean;
  items: SidebarItem[];
}

/**
 * The one application sidebar, configured per role.
 *
 * - Desktop: expanded (256px) with a collapse toggle to an icon rail (72px).
 * - Mobile: fixed brand bar + slide-in drawer with overlay.
 * - Active item: white/10 surface, gold left indicator bar, gold icon —
 *   gold stays an accent, never a full background.
 */
export default function AppSidebar({
  workspaceLabel,
  homeHref,
  sections,
  footerNote,
  extra,
  navLabel = 'Workspace navigation',
}: {
  workspaceLabel: string;
  homeHref: string;
  sections: SidebarSection[];
  footerNote?: ReactNode;
  extra?: ReactNode;
  navLabel?: string;
}) {
  const pathname = usePathname();
  const staff = homeHref === '/admin' || homeHref === '/faculty/dashboard';
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [folded, setFolded] = useState<string[]>([]);
  const storageKey = `rkive-nav:${workspaceLabel}`;
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? '{}');
      setCollapsed(saved.collapsed === true);
      if (Array.isArray(saved.folded)) setFolded(saved.folded);
    } catch { /* Storage may be disabled. */ }
  }, [storageKey]);

  function saveNavigation(compact: boolean, closed: string[]) {
    setCollapsed(compact);
    setFolded(closed);
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ collapsed: compact, folded: closed }));
    } catch { /* Keep the current in-memory preference. */ }
  }

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  const isActive = (item: SidebarItem) => {
    // In-page anchors (e.g. /panel#reviews) never claim the active state;
    // the exact dashboard item owns it on that path.
    if (item.href.includes('#')) return false;
    if (item.related?.includes(pathname)) return true;
    const path = item.href.split('?')[0];
    if (item.exact) return pathname === path;
    return pathname === path || pathname.startsWith(`${path}/`);
  };

  const renderItem = (item: SidebarItem, showLabels: boolean) => {
    const Icon = item.icon;
    const active = isActive(item);
    const itemClass = `relative flex h-10 items-center rounded-lg text-sm ${
      showLabels ? 'gap-3 px-3' : 'justify-center px-0'
    }`;
    if (item.locked) {
      return (
        <span
          key={`${item.href}-${item.name}`}
          aria-disabled="true"
          title={item.lockedHint || `${item.name} is locked`}
          className={`${itemClass} cursor-not-allowed text-blue-100/45`}
        >
          <Icon size={18} className="shrink-0" aria-hidden />
          {showLabels ? (
            <>
              <span className="min-w-0 flex-1 truncate">{item.name}</span>
              <Lock size={13} aria-hidden className="shrink-0" />
              <span className="sr-only">Locked{item.lockedHint ? `: ${item.lockedHint}` : ''}</span>
            </>
          ) : null}
        </span>
      );
    }
    return (
      <Link
        key={`${item.href}-${item.name}`}
        href={item.href}
        onClick={() => setMobileOpen(false)}
        title={!showLabels ? item.name : undefined}
        aria-label={!showLabels ? item.name : undefined}
        aria-current={active ? 'page' : undefined}
        className={`${itemClass} transition-colors ${
          active
            ? 'bg-white/10 font-semibold text-white'
            : 'text-blue-100/85 hover:bg-white/5 hover:text-white'
        }`}
      >
        {active ? (
          <span aria-hidden="true" className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-brandGold" />
        ) : null}
        <Icon size={18} className={`shrink-0 ${active ? 'text-brandGold' : ''}`} aria-hidden />
        {showLabels ? <span className="min-w-0 flex-1 truncate">{item.name}</span> : null}
        {item.badge && <span className={showLabels ? '' : 'absolute -right-1 -top-1'}>{item.badge}</span>}
      </Link>
    );
  };

  const renderNav = (showLabels: boolean) => (
    <nav aria-label={navLabel} className="rk-scroll flex-1 overflow-y-auto overflow-x-hidden px-3 py-4">
      {sections.map((section, sectionIndex) => (
        <div key={section.label ?? `section-${sectionIndex}`} className={sectionIndex > 0 ? 'mt-6' : ''}>
          {section.label && section.collapsible && showLabels ? (
            <button type="button" className="mb-1 flex w-full items-center justify-between px-3 py-1 text-[.65rem] font-bold uppercase tracking-[.15em] text-blue-100/70 hover:text-white"
              aria-expanded={!folded.includes(section.label)}
              onClick={() => {
                const name = section.label!;
                saveNavigation(collapsed, folded.includes(name) ? folded.filter(label => label !== name) : [...folded, name]);
              }}>
              {section.label}<ChevronDown aria-hidden size={14} className={folded.includes(section.label) ? '-rotate-90' : ''} />
            </button>
          ) : section.label && showLabels ? (
            <p className="mb-2 px-3 text-[.65rem] font-bold uppercase tracking-[.15em] text-blue-200/50">
              {section.label}
            </p>
          ) : sectionIndex > 0 ? (
            <div className="mb-3 border-t border-white/10" aria-hidden="true" />
          ) : null}
          <ul className="space-y-0.5" hidden={showLabels && folded.includes(section.label ?? '')}>
            {section.items.map((item) => (
              <li key={`${item.href}-${item.name}`}>{renderItem(item, showLabels)}</li>
            ))}
          </ul>
        </div>
      ))}
      {extra && showLabels ? <div className="mt-6">{extra}</div> : null}
      {!staff && footerNote && showLabels ? (
        <div className="mt-6 rounded-lg border border-white/10 bg-white/5 px-3 py-3 text-[11px] leading-5 text-blue-100/80">
          {footerNote}
        </div>
      ) : null}
    </nav>
  );

  const staffFooter = staff && <>
    <div className="admin-campus" aria-hidden="true" />
    {footerNote && <div className="shrink-0 border-t border-white/10 bg-white/5 px-5 py-4 [overflow-wrap:anywhere]">{footerNote}</div>}
  </>;

  const brand = (showLabels: boolean) => (
    <Link href={homeHref} className="flex min-w-0 items-center gap-3" aria-label={`RKIVE ${workspaceLabel} home`}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-brandGold text-brandNavy">
        <BookOpen size={18} aria-hidden />
      </span>
      {showLabels ? (
        <span className="min-w-0 overflow-hidden">
          <span className="block truncate font-serif text-[1.35rem] font-bold leading-tight tracking-[.07em] text-white">RKIVE</span>
          <span className="block truncate text-[10px] font-semibold uppercase tracking-[0.16em] text-blue-200/70">
            {workspaceLabel}
          </span>
        </span>
      ) : null}
    </Link>
  );

  return (
    <>
      {/* Mobile brand bar */}
      <div className="fixed inset-x-0 top-0 z-40 flex h-16 items-center justify-between border-b border-brandBorder bg-white px-4 md:hidden">
        <span className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brandGold text-brandNavy">
            <BookOpen size={16} aria-hidden />
          </span>
          <span className="font-serif text-base font-bold tracking-[.07em] text-brandNavy">RKIVE</span>
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-mutedSlate">{workspaceLabel}</span>
        </span>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation"
          aria-expanded={mobileOpen}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-brandNavy transition hover:bg-brandNavy-50"
        >
          <Menu size={20} />
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-40 bg-brandNavy-700/60 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}
      <aside
        aria-hidden={!mobileOpen}
        inert={!mobileOpen}
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-brandNavy text-white shadow-rk-lg transition-transform duration-200 md:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-4">
          {brand(true)}
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-blue-100 transition hover:bg-white/10 hover:text-white"
          >
            <X size={19} />
          </button>
        </div>
        {renderNav(true)}
        {staffFooter}
      </aside>

      {/* Desktop sidebar */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 flex-col bg-brandNavy text-white transition-[width] duration-200 md:flex ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className={`relative flex h-16 shrink-0 items-center border-b border-white/10 ${collapsed ? 'justify-center px-2' : 'px-4'}`}>
          {brand(!collapsed)}
        </div>
        {renderNav(!collapsed)}
        {!collapsed && staffFooter}
        <div className={staff ? 'absolute -right-3.5 top-[18px] z-20' : 'relative shrink-0 border-t border-white/10 p-3'}>
          <button
            type="button"
            onClick={() => saveNavigation(!collapsed, folded)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={staff
              ? 'grid size-7 place-items-center rounded-full border border-white/30 bg-brandNavy text-white shadow-md hover:bg-brandNavy-600 hover:text-brandGold'
              : 'absolute -right-3 top-1/2 z-20 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full border border-brandBorder bg-white text-brandNavy shadow-rk transition hover:bg-brandNavy-50'}
          >
            {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>
        </div>
      </aside>
    </>
  );
}
