'use client';

import Link from 'next/link';
import type { ComponentType, ReactNode } from 'react';

type IconType = ComponentType<{ size?: number; className?: string; 'aria-hidden'?: boolean }>;

const TONES: Record<string, string> = {
  navy: 'bg-brandNavy-50 text-brandNavy',
  gold: 'bg-brandGold/15 text-[#8a6d1f]',
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/15 text-[#a86a0a]',
  danger: 'bg-danger/10 text-danger',
};

/**
 * Compact dashboard statistic. Label sits above the value; the icon is a
 * quiet tinted tile, not a banner. Values must come from real API data.
 * Renders as a link when `href` is provided.
 */
export default function StatCard({
  label,
  value,
  icon: Icon,
  detail,
  href,
  tone = 'navy',
}: {
  label: string;
  value: ReactNode;
  icon: IconType;
  detail?: string;
  href?: string;
  tone?: 'navy' | 'gold' | 'success' | 'warning' | 'danger';
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-mutedSlate">{label}</p>
        <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${TONES[tone]}`}>
          <Icon size={16} aria-hidden />
        </span>
      </div>
      <p className="mt-2 font-sans text-[26px] font-bold leading-none tracking-tight text-ink">{value}</p>
      {detail ? <p className="mt-2 truncate text-xs text-mutedSlate" title={detail}>{detail}</p> : null}
    </>
  );

  if (href) {
    return (
      <Link href={href} className="rk-card block p-4 transition hover:border-brandNavy-200 hover:shadow-rk-md sm:p-5">
        {body}
      </Link>
    );
  }
  return <div className="rk-card p-4 sm:p-5">{body}</div>;
}
