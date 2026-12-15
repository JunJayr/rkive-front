'use client';

import Link from 'next/link';
import type { ComponentType, ReactNode } from 'react';

type IconType = ComponentType<{ size?: number; className?: string; 'aria-hidden'?: boolean }>;

/**
 * Reference-style statistic card: icon tile, large value, label, optional
 * detail line. Renders as a link when `href` is provided (every card must
 * lead somewhere useful). Values must come from real API data.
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
  const tones: Record<string, string> = {
    navy: 'bg-brandNavy-50 text-brandNavy',
    gold: 'bg-amber-50 text-amber-600',
    success: 'bg-emerald-50 text-success',
    warning: 'bg-amber-50 text-warning',
    danger: 'bg-rose-50 text-danger',
  };

  const body = (
    <>
      <span className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl ${tones[tone]}`}>
        <Icon size={20} aria-hidden />
      </span>
      <p className="mt-3 text-3xl font-extrabold tracking-tight text-ink">{value}</p>
      <p className="mt-1 text-sm font-semibold text-slate-700">{label}</p>
      {detail ? <p className="mt-0.5 text-xs text-mutedSlate">{detail}</p> : null}
    </>
  );

  if (href) {
    return (
      <Link href={href} className="rk-card block p-5 transition hover:-translate-y-0.5 hover:shadow-md">
        {body}
      </Link>
    );
  }
  return <div className="rk-card p-5">{body}</div>;
}
