import Link from 'next/link';
import { ArrowUpRight, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

const tones = {
  primary: 'bg-brandGold text-brandNavy',
  navy: 'bg-blue-50 text-blue-700',
  gold: 'bg-amber-50 text-amber-800',
  success: 'bg-emerald-50 text-emerald-700',
  warning: 'bg-orange-50 text-orange-700',
  danger: 'bg-rose-50 text-rose-700',
  teal: 'bg-teal-50 text-teal-700',
  purple: 'bg-violet-50 text-violet-700',
};
export type CardTone = keyof typeof tones;

export default function StatCard({ label, value, icon: Icon, detail, href, tone = 'navy', loading, onClick, pressed }: {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  detail?: string;
  href?: string;
  tone?: CardTone;
  loading?: boolean;
  onClick?: () => void;
  pressed?: boolean;
}) {
  const primary = tone === 'primary';
  const style = `min-w-0 rounded-2xl border p-4 shadow-sm sm:p-5 ${
    primary ? 'border-brandNavy bg-brandNavy text-white' : 'border-brandBorder bg-white text-brandNavy'}`;
  const body = <>
    <span className="flex items-center justify-between">
      <span className={`grid size-9 place-items-center rounded-xl ${tones[tone]}`}><Icon size={19} aria-hidden /></span>
      {href && <ArrowUpRight size={17} aria-hidden className="opacity-50 group-hover:opacity-100" />}
    </span>
    <span className={`mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 ${detail ? 'flex-col' : 'flex-col sm:flex-row'}`}>
      {loading ? <span role="status" aria-label={`Loading ${label}`} className="rk-skeleton h-8 w-14" /> :
        <strong className="max-w-full break-words text-2xl tabular-nums sm:text-3xl">{value}</strong>}
      <span className={`text-sm font-medium ${primary ? 'text-blue-100' : 'text-slate-600'}`}>{label}</span>
    </span>
    {detail && (loading ? <span className="rk-skeleton mt-2 block h-4 w-3/4" /> :
      <span className={`mt-2 block text-xs ${primary ? 'text-blue-100' : 'text-mutedSlate'}`}>{detail}</span>)}
  </>;
  const interactive = `${style} group block transition hover:shadow-md motion-safe:hover:-translate-y-0.5`;
  if (onClick) return <button type="button" aria-pressed={pressed} onClick={onClick} className={`${interactive} text-left`}>{body}</button>;
  return href ? <Link href={href} className={interactive}>{body}</Link>
    : <div className={style}>{body}</div>;
}
