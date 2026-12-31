'use client';

import type { ReactNode } from 'react';

import Footer from '@/components/common/Footer';
import Topbar from '@/components/common/workflow/Topbar';
import './staff.css';

/**
 * Standard authenticated workspace frame used by every role dashboard:
 * sidebar (role-specific) + sticky topbar + content column with consistent
 * gutters and max width + footer. Mobile spacing accounts for the fixed
 * brand bar rendered by the sidebar on small screens.
 */
export default function DashboardShell({
  sidebar,
  notificationsHref,
  dashboardHref,
  children,
}: {
  sidebar: ReactNode;
  notificationsHref: string;
  dashboardHref: string;
  children: ReactNode;
}) {
  const staff = dashboardHref === '/admin' || dashboardHref === '/faculty/dashboard';
  return (
    <div className={`rk-workspace-shell flex min-h-screen bg-brandSurface text-ink ${staff ? 'rk-staff' : ''}`}>
      {sidebar}
      <div className="flex min-w-0 flex-1 flex-col">
        <main className="flex-1 px-4 pb-14 pt-20 sm:px-6 md:pt-2 lg:px-8">
          <div className={`mx-auto w-full ${staff ? 'max-w-[1280px]' : 'max-w-5xl'}`}>
            <Topbar notificationsHref={notificationsHref} dashboardHref={dashboardHref} />
            {children}
          </div>
        </main>
        <Footer />
      </div>
    </div>
  );
}
