'use client';

import type { ReactNode } from 'react';

/**
 * Standard page heading for every workspace. Serif display title, small
 * contextual eyebrow, one-line description, optional right-side actions.
 */
export default function DashboardHeader({
  eyebrow,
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
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0 max-w-3xl">
        {eyebrow ? (
          <p className="rk-eyebrow mb-2 flex items-center gap-2">
            <span aria-hidden="true" className="inline-block h-px w-6 bg-brandGold" />
            {eyebrow}
          </p>
        ) : null}
        <h1 className="rk-page-title">{title}</h1>
        {subtitle ? <p className="mt-2 text-sm leading-6 text-mutedSlate">{subtitle}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </header>
  );
}
