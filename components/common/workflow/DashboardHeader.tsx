'use client';

import type { ReactNode } from 'react';

/**
 * Standard page heading for every workspace.
 */
export default function DashboardHeader({
  title,
  subtitle,
  children,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  children?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-b border-brandBorder pb-5">
      <div className="min-w-0 max-w-3xl">
        <h1 className="rk-page-title">{title}</h1>
        {subtitle ? <p className="rk-page-subtitle mt-2">{subtitle}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </header>
  );
}
