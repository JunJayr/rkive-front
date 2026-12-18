'use client';

import { useState, type ReactNode } from 'react';
import { Archive, RotateCcw } from 'lucide-react';

import { ActionSpinner, EmptyState, Notice } from '@/components/common/Feedback';
import {
  useClearReviewQueueItemsMutation,
  useGetReviewQueueClearsQuery,
  type ReviewQueueClearRecord,
  type ReviewQueueName,
} from '@/redux/features/authApiSlice';
import Panel from './Panel';

export type ReviewQueueTab = 'Queue' | 'Pending' | 'Reviewed' | 'Cleared';

export const REVIEW_QUEUE_TABS: ReviewQueueTab[] = ['Queue', 'Pending', 'Reviewed', 'Cleared'];

export type ReviewQueueMessage = { tone: 'success' | 'error'; text: string } | null;

/**
 * Server-persisted Reviewed/Cleared state for one of the five review queues.
 *
 * The backend only accepts keys for decided items belonging to the signed-in
 * reviewer, so pending/actionable work can never be hidden by a client.
 */
export function usePersistedReviewQueue(queue: ReviewQueueName) {
  const clears = useGetReviewQueueClearsQuery(queue, { refetchOnMountOrArgChange: true });
  const [mutate, { isLoading: busy }] = useClearReviewQueueItemsMutation();
  const [message, setMessage] = useState<ReviewQueueMessage>(null);
  const keys = clears.data?.keys ?? [];
  const cleared = new Set(keys);
  const isCleared = (key?: string | null) => Boolean(key && cleared.has(key));

  const run = async (action: 'clear' | 'restore', selected: string[], text: string) => {
    if (!selected.length) return;
    setMessage(null);
    try {
      // The mutation invalidates the Workflow tag, so the subscribed clears
      // query refreshes itself; no duplicate request is issued here.
      await mutate({ queue, keys: selected, action }).unwrap();
      setMessage({ tone: 'success', text });
    } catch (error) {
      const detail = error && typeof error === 'object' && 'data' in error
        ? (error as { data?: { error?: string } }).data?.error
        : '';
      setMessage({ tone: 'error', text: detail || 'The review queue could not be updated.' });
    }
  };

  return {
    record: clears.data as ReviewQueueClearRecord | undefined,
    keys,
    isCleared,
    busy,
    loading: clears.isLoading,
    failed: clears.isError,
    retry: clears.refetch,
    message,
    setMessage,
    clear: (selected: string[]) => run(
      'clear', selected,
      'Reviewed items moved to Cleared. Academic records and approvals are unchanged.',
    ),
    restore: (selected: string[]) => run(
      'restore', selected, 'Selected items restored to Reviewed.',
    ),
  };
}

function TabButton({
  tab, active, count, onSelect,
}: {
  tab: ReviewQueueTab; active: boolean; count: number; onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onSelect}
      className={`flex min-h-11 items-center justify-between gap-1 border-b-2 py-2 text-xs font-bold sm:gap-2 ${
        active ? 'border-brandGold text-brandNavy' : 'border-transparent text-slate-600 hover:text-brandNavy'
      }`}
    >
      {tab}
      <span className={`rounded-full px-2 py-0.5 ${active ? 'bg-brandNavy text-white' : 'bg-brandSurface'}`}>
        {count}
      </span>
    </button>
  );
}

/**
 * Shared visual/interaction shell for the five review queues: white card,
 * header icon/title/description, right-aligned Clear reviewed action and the
 * Queue/Pending/Reviewed/Cleared tabs with accurate counters.
 */
export default function ReviewQueue({
  title, icon, description, ariaLabel, counts, activeTab, onTabChange,
  onClearReviewed, onRestoreSelected, selectedCount = 0, clearBusy = false,
  clearDisabled = false, loading = false, failed = false, onRetry, message,
  emptyTitle, emptyDescription, children, footer,
}: {
  title: ReactNode;
  icon: ReactNode;
  description: string;
  ariaLabel: string;
  counts: Record<ReviewQueueTab, number>;
  activeTab: ReviewQueueTab;
  onTabChange: (tab: ReviewQueueTab) => void;
  onClearReviewed?: () => void;
  onRestoreSelected?: () => void;
  selectedCount?: number;
  clearBusy?: boolean;
  clearDisabled?: boolean;
  loading?: boolean;
  failed?: boolean;
  onRetry?: () => void;
  message?: ReviewQueueMessage;
  emptyTitle: string;
  emptyDescription: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const reviewedCount = counts.Reviewed;
  return (
    <Panel
      title={<span className="flex items-center gap-2">{icon}{title}</span>}
      description={description}
      ariaLabel={ariaLabel}
      padded={false}
      actions={activeTab === 'Cleared' ? (
        onRestoreSelected ? (
          <button
            type="button"
            className="rk-btn-secondary rk-btn-sm"
            disabled={!selectedCount || clearBusy}
            onClick={onRestoreSelected}
          >
            <RotateCcw size={15} aria-hidden /> Restore selected ({selectedCount})
          </button>
        ) : null
      ) : (
        onClearReviewed ? (
          <button
            type="button"
            className="rk-btn-secondary rk-btn-sm"
            disabled={!reviewedCount || clearBusy || clearDisabled}
            onClick={onClearReviewed}
          >
            <Archive size={15} aria-hidden /> Clear reviewed{reviewedCount ? ` (${reviewedCount})` : ''}
          </button>
        ) : null
      )}
    >
      <div
        className="grid grid-cols-2 gap-x-4 border-b border-brandBorder px-5 sm:flex sm:gap-x-5 sm:px-6"
        role="group"
        aria-label={`${typeof title === 'string' ? title : ariaLabel} filters`}
      >
        {REVIEW_QUEUE_TABS.map((tab) => (
          <TabButton
            key={tab}
            tab={tab}
            active={tab === activeTab}
            count={counts[tab]}
            onSelect={() => onTabChange(tab)}
          />
        ))}
      </div>
      {failed && (
        <div className="p-4">
          <Notice title="This review queue could not be loaded" tone="error" onRetry={onRetry} />
        </div>
      )}
      {message && (
        <p
          role="status"
          className={`px-5 py-3 text-xs font-semibold sm:px-6 ${
            message.tone === 'error' ? 'bg-danger/10 text-[#9c2b2b]' : 'bg-success/10 text-[#0c5c3f]'
          }`}
        >
          {message.text}
        </p>
      )}
      {loading ? (
        <div className="p-5"><ActionSpinner label="Loading review queue" /></div>
      ) : failed ? null : (
        <>
          {children}
          {footer}
        </>
      )}
      {!loading && !failed && counts[activeTab] === 0 && (
        <div className="p-4">
          <EmptyState title={emptyTitle} description={emptyDescription} />
        </div>
      )}
    </Panel>
  );
}

/** Small role/action badge used on unified queue cards. */
export function QueueBadge({
  label, tone = 'neutral',
}: {
  label: string; tone?: 'neutral' | 'gold' | 'success' | 'danger' | 'navy';
}) {
  const tones = {
    neutral: 'bg-brandSurface text-slate-700 ring-brandBorder',
    gold: 'bg-brandGold/15 text-[#7c4a08] ring-brandGold/40',
    success: 'bg-success/10 text-[#0c5c3f] ring-success/30',
    danger: 'bg-danger/10 text-[#9c2b2b] ring-danger/30',
    navy: 'bg-brandNavy-50 text-brandNavy ring-brandNavy/20',
  } as const;
  return (
    <span className={`rk-badge ring-1 ${tones[tone]}`}>{label}</span>
  );
}
