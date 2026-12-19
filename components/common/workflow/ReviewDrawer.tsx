'use client';

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Check, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { StatusBadge } from '@/components/common/Feedback';
import type { RegistrationDecision } from '@/redux/features/authApiSlice';
import { workflowErrorText } from './errors';
import type { ReviewItem } from './reviewFilters';
import styles from './ReviewDrawer.module.css';

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="rounded-xl border border-brandBorder bg-white shadow-sm">
    <h3 className="border-b border-brandBorder px-4 py-3 font-sans text-sm font-bold text-brandNavy sm:px-5">{title}</h3>
    <div className="space-y-3 p-4 text-[13px] leading-5 text-slate-600 sm:px-5">{children}</div>
  </section>;
}

type Action = (decision: RegistrationDecision, reason: string, comments: string) => Promise<unknown>;
export type DrawerProps = { item: ReviewItem; category: string; close: () => void };

export default function ReviewDrawer({ item, category, close, children, decide, busy, blockApproval, confirmApproval, beforeActions }: DrawerProps & {
  beforeActions?: ReactNode;
  children: ReactNode; decide?: Action; busy?: boolean; blockApproval?: string; confirmApproval?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const title = useId();
  const [closing, setClosing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [reason, setReason] = useState('');
  const [comments, setComments] = useState('');
  const [confirm, setConfirm] = useState<RegistrationDecision | null>(null);
  const actionable = item.outcome === 'Needs Review' && !!decide;
  const invite = item.kind === 'invitation';
  const endorsement = item.kind === 'adviser';
  const primary = invite ? 'Accept' : endorsement ? 'Endorse' : 'Approve';
  const personal = item.outcome === 'Approved' ? (invite ? 'Accepted' : endorsement ? 'Endorsed' : 'Approved')
    : item.outcome === 'Declined' ? 'Declined' : item.outcome === 'Needs Review' ? 'Pending' : '';
  const disabled = busy || saving || closing;

  useLayoutEffect(() => {
    const node = dialog.current!;
    const trigger = document.activeElement;
    const root = document.documentElement;
    const { overflow, scrollbarGutter } = root.style;
    if (window.innerWidth > root.clientWidth) root.style.scrollbarGutter = 'stable';
    root.style.overflow = 'hidden';
    node.showModal();
    return () => {
      node.close();
      root.style.overflow = overflow;
      root.style.scrollbarGutter = scrollbarGutter;
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  const dismiss = () => {
    if (saving) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) close();
    else setClosing(true);
  };
  const submit = async (decision: RegistrationDecision) => {
    if (!decide || disabled || !actionable) return;
    setError('');
    if (decision !== 'approved' && !reason.trim()) {
      setError('Enter a reason before declining or requesting a revision.');
      field.current?.focus();
      return;
    }
    if (!confirm && ((confirmApproval && decision === 'approved') || (invite && decision === 'rejected'))) {
      setConfirm(decision);
      return;
    }
    setSaving(true);
    try {
      await decide(decision, reason.trim(), comments.trim());
      toast.success(decision === 'approved' ? (invite ? 'Invitation accepted.' : endorsement ? 'Application endorsed.' : 'Submission approved.')
        : decision === 'revision_required' ? 'Revision requested.' : 'Decline recorded.');
      close();
    } catch (err) {
      setError(workflowErrorText(err));
      setConfirm(null);
      setSaving(false);
    }
  };
  return <dialog ref={dialog} aria-labelledby={title} className={styles.drawer} data-closing={closing}
    onCancel={event => { event.preventDefault(); if (confirm) setConfirm(null); else dismiss(); }}
    onClick={event => { if (event.target === event.currentTarget) dismiss(); }}
    onAnimationEnd={event => { if (closing && event.target === event.currentTarget) close(); }}>
    <div className="flex h-full flex-col bg-brandSurface text-ink [overflow-wrap:anywhere]">
      <header className="flex shrink-0 items-start justify-between gap-3 border-b border-brandBorder bg-white px-5 py-4 sm:px-7 sm:py-5">
        <div>
          <h2 id={title} className="font-sans text-lg font-bold text-brandNavy">{category}</h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-mutedSlate">
            {item.role && <span>{item.role}</span>}
            {item.status && <StatusBadge status={item.status} label={`Overall: ${item.status.replaceAll('_', ' ')}`} />}
            {personal &&
              <StatusBadge status={item.outcome} label={`You: ${personal}`} />}
          </div>
        </div>
        <button type="button" disabled={saving} aria-label="Close review" onClick={dismiss} className="rounded-lg p-2 text-brandNavy hover:bg-brandSurface"><X size={20} /></button>
      </header>
      <div tabIndex={0} aria-label="Submission details" role="region" className="rk-scroll min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 focus-visible:outline-brandGold sm:p-6">
        {children}
        {actionable && <Section title={invite ? 'Invitation response' : 'Your review'}>
          {!beforeActions && blockApproval && <p className="text-amber-900">{blockApproval}</p>}
          <label className="block">
            <span className="rk-label">{invite ? 'Reason for declining' : endorsement ? 'Remarks (required to return)'
              : item.kind === 'nomination' ? 'Remarks (required for decline or revision)' : 'Reason for decline or revision'}</span>
            <textarea ref={field} className="rk-textarea" value={reason} disabled={!!confirm || disabled} rows={3}
              maxLength={invite ? 1000 : undefined} onChange={e => { setReason(e.target.value); setError(''); }} />
          </label>
          {item.kind === 'panel' && <label className="block"><span className="rk-label">Additional comments (optional)</span>
            <textarea className="rk-textarea" rows={2} disabled={!!confirm || disabled} value={comments} onChange={e => setComments(e.target.value)} /></label>}
        </Section>}
        {beforeActions && <fieldset disabled={disabled || !!confirm}>{beforeActions}</fieldset>}
      </div>
      <footer className="max-h-[45dvh] shrink-0 space-y-3 overflow-y-auto border-t border-brandBorder bg-white px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {confirm && <p role="alert" className="text-sm text-ink">{confirm === 'approved' ? confirmApproval : 'Declining removes you from this panel and requests a replacement. Confirm your decision?'}</p>}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {!actionable ? <button className="rk-btn-secondary" onClick={dismiss}>Close</button>
            : confirm ? <>
              <button className="rk-btn-secondary" disabled={disabled} onClick={() => setConfirm(null)}>Cancel</button>
              <button className={confirm === 'approved' ? 'rk-btn-primary' : 'rk-btn-danger'} disabled={disabled} onClick={() => submit(confirm)}>
                {confirm === 'approved' ? `Confirm ${endorsement ? 'endorsement' : 'approval'}` : 'Confirm decline'}
              </button>
            </> : <>
              {!endorsement && <button className="rk-btn-danger-outline rk-btn-sm min-h-10" disabled={disabled} onClick={() => submit('rejected')}>Decline</button>}
              {!invite && <button className="rk-btn-secondary rk-btn-sm min-h-10" disabled={disabled} onClick={() => submit('revision_required')}>{endorsement ? 'Return for revision' : 'Request revision'}</button>}
              <button className="rk-btn-primary rk-btn-sm min-h-10" disabled={disabled || !!blockApproval} onClick={() => submit('approved')}><Check size={15} />{primary}</button>
            </>}
        </div>
      </footer>
    </div>
  </dialog>;
}
