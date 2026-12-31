'use client';

import type { ReactNode } from 'react';
import {
  FiAlertCircle,
  FiCheckCircle,
  FiInbox,
  FiRefreshCw,
} from 'react-icons/fi';

import Spinner from '@/components/common/Spinner';

type Tone = 'info' | 'success' | 'warning' | 'error';

const toneStyles: Record<Tone, { wrap: string; icon: ReactNode }> = {
  info: {
    wrap: 'border-brandNavy-100 bg-brandNavy-50 text-brandNavy',
    icon: <FiAlertCircle size={18} aria-hidden="true" />,
  },
  success: {
    wrap: 'border-success/25 bg-success/10 text-[#0c5c3f]',
    icon: <FiCheckCircle size={18} aria-hidden="true" />,
  },
  warning: {
    wrap: 'border-warning/40 bg-warning/10 text-[#7c4a08]',
    icon: <FiAlertCircle size={18} aria-hidden="true" />,
  },
  error: {
    wrap: 'border-danger/25 bg-danger/10 text-[#9c2b2b]',
    icon: <FiAlertCircle size={18} aria-hidden="true" />,
  },
};

export function ActionSpinner({ label = 'Working' }: { label?: string }) {
  return (
    <span role="status" aria-live="polite" className="inline-flex items-center gap-2 text-xs font-semibold text-brandNavy">
      <Spinner sm label={label} />
      {label}
    </span>
  );
}

export function RouteSkeleton({
  cards = 4,
  compact = false,
  label = 'Loading page',
}: {
  cards?: number;
  compact?: boolean;
  label?: string;
}) {
  return (
    <div role="status" aria-label={label} className="mx-auto w-full max-w-[1440px]">
      {!compact && <div className="mb-6 space-y-3">
        <div className="rk-skeleton h-9 w-2/3 max-w-sm" />
        <div className="rk-skeleton h-4 w-40" />
      </div>}
      <div className={`grid ${cards === 5 ? 'grid-cols-2 gap-4 xl:grid-cols-5' : cards === 3 ? 'gap-3 sm:grid-cols-3 lg:gap-5' : 'grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5'}`}>
        {Array.from({ length: cards }).map((_, index) => (
          <div key={index} className="rk-card space-y-3 p-5">
            <div className="rk-skeleton h-9 w-9 rounded-lg" />
            <div className="rk-skeleton h-9 w-3/4" />
          </div>
        ))}
      </div>
      <div className="rk-card mt-6 space-y-4 p-5">
        <div className="rk-skeleton h-5 w-48" />
        <div className="rk-skeleton h-12 w-full" />
        <div className="rk-skeleton h-12 w-full" />
        <div className="rk-skeleton h-12 w-3/4" />
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function Notice({
  tone = 'info',
  title,
  message,
  onRetry,
  retryLabel = 'Retry',
}: {
  tone?: Tone;
  title: string;
  message?: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  const style = toneStyles[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
      className={`flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-start sm:justify-between ${style.wrap}`}
    >
      <div className="flex gap-3">
        <span className="mt-0.5 shrink-0">{style.icon}</span>
        <div>
          <p className="text-sm font-bold">{title}</p>
          {message ? <div className="mt-1 text-xs leading-5 opacity-90">{message}</div> : null}
        </div>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex shrink-0 items-center gap-2 self-start rounded-lg border border-current/20 bg-white/60 px-3 py-2 text-xs font-bold transition hover:bg-white/90"
        >
          <FiRefreshCw size={14} aria-hidden="true" />
          {retryLabel}
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex min-h-44 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-brandBorder bg-brandSurface px-6 py-10 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-brandNavy shadow-sm ring-1 ring-brandBorder">
        <FiInbox size={19} aria-hidden="true" />
      </span>
      <div>
        <p className="text-sm font-bold text-ink">{title}</p>
        {description ? <p className="mt-1 text-xs leading-5 text-mutedSlate">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'gold' | 'purple';

// Keep complete class names visible to Tailwind's production scanner.
const badgeClasses: Record<BadgeTone, string> = {
  purple: 'bg-violet-50 text-violet-800 border-violet-200',
  success: 'rk-badge--success', warning: 'rk-badge--warning', danger: 'rk-badge--danger',
  info: 'rk-badge--info', neutral: 'rk-badge--neutral', gold: 'rk-badge--gold',
};

const STATUS_TONES: Record<string, BadgeTone> = {
  approved: 'success',
  accepted: 'success',
  confirmed: 'success',
  active: 'success',
  valid: 'success',
  success: 'success',
  completed: 'success',
  signed: 'success',

  submitted: 'info',
  pending: 'info',
  proposed: 'info',
  adviser_endorsed: 'info',
  adviser_approved: 'info',
  panel_review: 'info',
  panel_invited: 'info',
  replacement_required: 'warning',
  enrolled: 'info',
  invited: 'info',

  recommended: 'purple',

  revision_required: 'warning',
  returned: 'warning',
  awaiting: 'warning',

  rejected: 'danger',
  declined: 'danger',
  failed: 'danger',
  invalid: 'danger',
  error: 'danger',

  draft: 'neutral',
  inactive: 'neutral',
  locked: 'neutral',
  not_started: 'neutral',
  unknown: 'neutral',
};

export function statusTone(status?: string | null): BadgeTone {
  return STATUS_TONES[(status || '').toLowerCase()] || 'neutral';
}

export function humanizeStatus(status?: string | null): string {
  return (status || 'unknown').replace(/_/g, ' ');
}

/**
 * Single status indicator for the whole application. Tone is semantic
 * (success / info / warning / danger / neutral / gold); the label text is
 * always rendered so status is never conveyed by colour alone.
 */
export function StatusBadge({
  status,
  label,
  withDot = true,
}: {
  status?: string | null;
  label?: string;
  withDot?: boolean;
}) {
  const tone = statusTone(status);
  return (
    <span className={`rk-badge ${badgeClasses[tone]}`}>
      {withDot ? (
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-70"
        />
      ) : null}
      {label ?? humanizeStatus(status)}
    </span>
  );
}
