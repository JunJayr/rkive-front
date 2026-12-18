import type { RegistrationDecision } from '@/redux/features/authApiSlice';

export default function DecisionButtons({ busy, onDecide }: {
  busy: boolean;
  onDecide: (decision: RegistrationDecision) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy} onClick={() => onDecide('approved')} className="rk-btn-success rk-btn-sm">Approve</button>
      <button type="button" disabled={busy} onClick={() => onDecide('revision_required')} className="rk-btn-amber rk-btn-sm">Request revision</button>
      <button type="button" disabled={busy} onClick={() => onDecide('rejected')} className="rk-btn-danger-outline rk-btn-sm">Reject</button>
    </div>
  );
}
