'use client';

import type { ReactNode } from 'react';

/** Standard dashboard page heading used across roles (reference style). */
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
    <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.2em] text-brandGold">{eyebrow}</p>
        ) : null}
        <h1 className="font-serif text-3xl font-extrabold tracking-tight text-brandNavy">{title}</h1>
        {subtitle ? <p className="mt-2 max-w-3xl text-sm leading-6 text-mutedSlate">{subtitle}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </header>
  );
}
