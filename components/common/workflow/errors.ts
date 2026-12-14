/** Extract a human-readable message from an RTK Query / backend error. */
export function workflowErrorText(error: unknown): string {
  const data = (error as { data?: unknown } | null)?.data;
  if (typeof data === 'string' && data.trim()) return data;
  if (data && typeof data === 'object') {
    const record = data as Record<string, unknown>;
    if (typeof record.error === 'string' && record.error) return record.error;
    if (typeof record.detail === 'string' && record.detail) return record.detail;
    if (Array.isArray(record.reasons) && record.reasons.length) {
      return (record.reasons as string[]).join(' ');
    }
    if (Array.isArray(record.conflicts) && record.conflicts.length) {
      return (record.conflicts as Array<Record<string, unknown>>)
        .map((c) => `${c.stage_label ?? ''} ${c.group ?? ''} ${c.date ?? ''} ${c.start_time ?? ''}-${c.end_time ?? ''}`.trim())
        .join('; ');
    }
    const fieldMessages: string[] = [];
    Object.values(record).forEach((value) => {
      if (Array.isArray(value)) value.forEach((m) => fieldMessages.push(String(m)));
      else if (typeof value === 'string') fieldMessages.push(value);
    });
    if (fieldMessages.length) return fieldMessages.join(' ');
  }
  return 'Unable to complete the request. Please try again.';
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString();
}

export const workflowInputClass =
  'w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#12186E] focus:ring-2 focus:ring-[#12186E]/15 disabled:bg-slate-50';
