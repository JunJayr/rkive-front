import type { WorkflowApplication } from '@/redux/features/authApiSlice';
import { StatusBadge } from '@/components/common/Feedback';
import { FacultyDefenseReview } from '@/components/common/workflow/ApprovalActions';

export function HeadReview({ selected, close, detailError }: {
  selected: WorkflowApplication; close: () => void; detailError: boolean;
}) {
  return (
    <FacultyDefenseReview application={selected} role="department_head" close={close} detailError={detailError}
      panel={!!selected.panel_confirmations?.declined?.length && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          The assigned adviser must replace declined panelists before approval.
        </p>
      )}
      history={!!selected.panel_history?.length && (
        <details className="rounded-xl border border-brandBorder px-4 py-3 text-sm">
          <summary className="cursor-pointer font-semibold">Response history ({selected.panel_history.length})</summary>
          <ul className="mt-3 space-y-1.5 text-xs text-mutedSlate">
            {selected.panel_history.map(h => (
              <li key={h.assignment_id} className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-ink">{h.name}</span> — {h.position_label} — <StatusBadge status={h.response} withDot={false} />
                {h.response_reason && <span>({h.response_reason})</span>}
              </li>
            ))}
          </ul>
        </details>
      )}
    />
  );
}
