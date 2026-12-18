'use client';

import { useEffect, useRef } from 'react';
import { AlertTriangle, X } from 'lucide-react';

import Spinner from '@/components/common/Spinner';

/**
 * Confirmation dialog for consequential actions (final approvals, declines,
 * returns). Renders nothing when closed; confirm/cancel are always wired.
 * Closes on Escape and backdrop click; focus moves to Cancel on open so a
 * consequential action cannot be triggered by a stray Enter.
 */
export default function ConfirmationModal({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  busy = false,
  confirmDisabled = false,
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
  confirmDisabled?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onCancel();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close confirmation" className="absolute inset-0 bg-brandNavy/50 backdrop-blur-sm" onClick={onCancel} disabled={busy} />
      <div className="relative w-full max-w-md rounded-xl bg-white p-6 shadow-rk-lg">
        <button
          type="button"
          aria-label="Close"
          onClick={onCancel}
          disabled={busy}
          className="absolute right-3 top-3 rounded-md p-1.5 text-mutedSlate transition hover:bg-brandSurface hover:text-ink disabled:opacity-50"
        >
          <X size={18} />
        </button>
        <div className="flex items-start gap-3">
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${danger ? 'bg-danger/10 text-danger' : 'bg-warning/15 text-[#a86a0a]'}`}>
            <AlertTriangle size={19} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="font-sans text-base font-bold text-ink">{title}</h3>
            <div className="mt-1.5 text-sm leading-6 text-mutedSlate">{message}</div>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button ref={cancelRef} type="button" onClick={onCancel} disabled={busy} className="rk-btn-secondary disabled:opacity-50">
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy || confirmDisabled}
            className={`${danger ? 'rk-btn-danger' : 'rk-btn-primary'} inline-flex items-center gap-2 disabled:opacity-50`}
          >
            {busy ? <Spinner sm /> : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
