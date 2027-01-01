'use client';

import { createContext, useContext, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Check, X } from 'lucide-react';
import { toast } from 'react-toastify';
import Link from 'next/link';
import { useGetProfileQuery, useGetPanelRegistrationQuery, type RegistrationDecision } from '@/redux/features/authApiSlice';
import { workflowErrorText } from './errors';
import type { ReviewItem } from './reviewFilters';
import styles from './ReviewDrawer.module.css';

type ReviewSummary = {
  category: string;
  status?: string;
  outcome?: ReviewItem['outcome'];
  personal?: string;
  role?: string;
  stage?: string;
};

const ReviewSummaryContext = createContext<ReviewSummary>({ category: '' });

export function useReviewSummary() {
  return useContext(ReviewSummaryContext);
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="rounded-xl border border-brandBorder bg-white">
    <h3 className="border-b border-brandBorder px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-600 sm:px-5">{title}</h3>
    <div className="space-y-2 px-4 py-3 text-[13px] leading-5 text-slate-600 sm:px-5">{children}</div>
  </section>;
}

type Action = (decision: RegistrationDecision, remarks: string, consent: boolean) => Promise<unknown>;
export type DrawerProps = { item: ReviewItem; category: string; close: () => void };

type Props = DrawerProps & {
  signing?: 'profile' | 'panel';
  beforeActions?: ReactNode;
  children: ReactNode; decide?: Action; busy?: boolean; blockApproval?: string; confirmApproval?: string;
};

export default function ReviewDrawer(props: Props) {
  return <DecisionDrawer key={`${props.item.id}:${props.item.outcome}:${!!props.decide}`} {...props} />;
}

function DecisionDrawer({ item, category, close, children, decide, busy, blockApproval, confirmApproval, beforeActions, signing }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const title = useId();
  const [closing, setClosing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [reason, setReason] = useState('');
  const [consent, setConsent] = useState(false);
  const [missingSignature, setMissingSignature] = useState(false);
  const [confirm, setConfirm] = useState<RegistrationDecision | null>(null);
  const actionable = item.outcome === 'Needs Review' && !!decide;
  const invite = item.kind === 'invitation';
  const endorsement = item.kind === 'adviser';
  const recommend = item.kind === 'department_head';
  const returnOnly = endorsement || recommend || item.kind === 'dean';
  const primary = invite ? 'Accept' : endorsement ? 'Endorse' : recommend ? 'Recommend' : 'Approve';
  const needsSignature = actionable && !!signing;
  const profile = useGetProfileQuery(undefined, { skip: !needsSignature, refetchOnMountOrArgChange: true });
  const registration = useGetPanelRegistrationQuery(undefined, {
    skip: !needsSignature || signing !== 'panel' || !profile.currentData || profile.currentData.has_signature,
  });
  const checking = profile.isFetching || registration.isFetching;
  const available = !missingSignature && !profile.isError && !registration.isError &&
    (profile.currentData?.has_signature || registration.currentData?.has_signature);
  const blocked = !!blockApproval || (needsSignature && (checking || !available || !consent));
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
    if (!decide || disabled || !actionable || (decision === 'approved' && blocked)) return;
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
      await decide(decision, reason.trim(), decision === 'approved' && needsSignature && consent);
      toast.success(decision === 'approved' ? (invite ? 'Invitation accepted.' : endorsement ? 'Application endorsed.' : recommend ? 'Application recommended.' : 'Submission approved.')
        : decision === 'revision_required' ? 'Revision requested.' : 'Decline recorded.');
      close();
    } catch (err) {
      if ((err as { data?: { code?: string } })?.data?.code === 'signature_required') setMissingSignature(true);
      else setError(workflowErrorText(err));
      setConsent(false);
      setConfirm(null);
      setSaving(false);
    }
  };
  return <dialog ref={dialog} aria-labelledby={title} className={styles.drawer} data-closing={closing}
    onCancel={event => { event.preventDefault(); if (confirm) setConfirm(null); else dismiss(); }}
    onClick={event => { if (event.target === event.currentTarget) dismiss(); }}
    onAnimationEnd={event => { if (closing && event.target === event.currentTarget) close(); }}>
    <div className="flex h-full flex-col bg-white text-ink [overflow-wrap:anywhere]">
      <header className="sticky top-0 z-10 flex shrink-0 items-center justify-between gap-3 border-b border-brandBorder bg-white px-5 py-4">
        <div className="min-w-0">
          <h2 id={title} className="font-serif text-2xl font-bold text-brandNavy">{category}</h2>
          {item.department && <p className="mt-1 text-sm text-mutedSlate">{item.department}</p>}
        </div>
        <button type="button" disabled={saving} aria-label="Close review" onClick={dismiss} className="rounded-lg p-2 hover:bg-brandSurface"><X size={19} /></button>
      </header>
      <div tabIndex={0} aria-label="Submission details" role="region" className="rk-scroll min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-5 focus-visible:outline-brandGold">
        <ReviewSummaryContext.Provider value={{ category, status: item.status, outcome: item.outcome, personal, role: item.role, stage: item.stage }}>
          {children}
        </ReviewSummaryContext.Provider>
        {beforeActions && <fieldset disabled={disabled || !!confirm}>{beforeActions}</fieldset>}
        {actionable && <Section title="Remarks">
          {!beforeActions && blockApproval && <p className="text-amber-900">{blockApproval}</p>}
          <textarea ref={field} aria-label="Remarks" className="rk-textarea" value={reason} disabled={!!confirm || disabled} rows={2}
            placeholder={invite ? 'Required to decline' : returnOnly ? 'Required to return for revision' : 'Required to decline or request revision'}
            maxLength={invite ? 1000 : undefined} onChange={e => { setReason(e.target.value); setError(''); }} />
        </Section>}
      </div>
      {actionable && <footer className="sticky bottom-0 max-h-[45dvh] shrink-0 space-y-3 overflow-y-auto border-t border-brandBorder bg-white px-4 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:px-5">
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {confirm && <p role="alert" className="text-sm text-ink">{confirm === 'approved' ? confirmApproval : 'Declining removes you from this panel and requests a replacement. Confirm your decision?'}</p>}
        {needsSignature && confirm !== 'rejected' && (checking ? <p role="status" className="text-xs">Checking e-signature…</p>
          : profile.isError || registration.isError ? <button className="rk-link" onClick={() => void (profile.isError ? profile : registration).refetch()}>Unable to check e-signature. Retry</button>
          : !available ? <p className="text-sm">Please set up your e-signature in <Link className="rk-link" href="/profile">Profile</Link></p>
          : <label className="flex items-start gap-2 text-[13px] leading-5 text-brandNavy">
            <input type="checkbox" className="mt-0.5 rounded border-brandBorder text-brandNavy focus:ring-brandGold"
              checked={consent} disabled={disabled || !!confirm} onChange={e => setConsent(e.target.checked)} />
            I authorize the use of my saved e-signature on this document.
          </label>)}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {confirm ? <>
              <button className="rk-btn-secondary" disabled={disabled} onClick={() => setConfirm(null)}>Cancel</button>
              <button className={confirm === 'approved' ? 'rk-btn-primary' : 'rk-btn-danger'} disabled={disabled || (confirm === 'approved' && blocked)} onClick={() => submit(confirm)}>
                {confirm === 'approved' ? `Confirm ${endorsement ? 'endorsement' : recommend ? 'recommendation' : 'approval'}` : 'Confirm decline'}
              </button>
            </> : <>
              {!returnOnly && <button className="rk-btn-danger-outline rk-btn-sm min-h-10" disabled={disabled} onClick={() => submit('rejected')}>Decline</button>}
              {!invite && <button className="rk-btn-secondary rk-btn-sm min-h-10" disabled={disabled} onClick={() => submit('revision_required')}>{returnOnly ? 'Return for revision' : 'Request revision'}</button>}
              <button className="rk-btn-primary rk-btn-sm min-h-10" disabled={disabled || blocked} onClick={() => submit('approved')}><Check size={15} />{primary}</button>
            </>}
        </div>
      </footer>}
    </div>
  </dialog>;
}
