'use client';

import { AlertTriangle, X } from 'lucide-react';

import Spinner from '@/components/common/Spinner';

/**
 * Confirmation dialog for consequential actions (final approvals, declines,
 * returns). Renders nothing when closed; confirm/cancel are always wired.
 */
export default function ConfirmationModal({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close confirmation" className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
        <button
          type="button"
          aria-label="Close"
          onClick={onCancel}
          className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          <X size={18} />
        </button>
        <div className="flex items-start gap-3">
          <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${danger ? 'bg-rose-50 text-danger' : 'bg-amber-50 text-warning'}`}>
            <AlertTriangle size={20} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-ink">{title}</h3>
            <div className="mt-1.5 text-sm leading-6 text-mutedSlate">{message}</div>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onCancel} disabled={busy} className="rk-button-secondary disabled:opacity-50">
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`${danger ? 'bg-danger hover:bg-rose-700' : ''} rk-button-primary inline-flex items-center gap-2 disabled:opacity-50`}
          >
            {busy ? <Spinner sm /> : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
