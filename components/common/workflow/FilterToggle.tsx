import { SlidersHorizontal } from 'lucide-react';

export default function FilterToggle({ expanded, toggle, controls, count }: {
  expanded: boolean; toggle: () => void; controls: string; count: number;
}) {
  return (
    <button type="button" className="rk-btn-secondary shrink-0 aria-expanded:bg-brandNavy-50"
      aria-expanded={expanded} aria-controls={controls} onClick={toggle}>
      <SlidersHorizontal size={16} aria-hidden /> Filters
      {count > 0 && <span className="rounded-full bg-brandNavy px-1.5 text-xs text-white">{count}</span>}
    </button>
  );
}
