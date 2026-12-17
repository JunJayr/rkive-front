import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Accessible pagination bar for server-paginated panel listings.
 * Renders nothing meaningful when there is a single page and no page-size
 * control is requested.
 */
export default function PaginationBar({
  page,
  totalPages,
  total,
  pageSize,
  onPageChange,
  onPageSizeChange,
  itemLabel = 'records',
}: {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  itemLabel?: string;
}) {
  if (total === 0) return null;
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-mutedSlate" aria-label="Pagination">
      <span aria-live="polite">
        Showing {start}–{end} of {total} {itemLabel} · Page {page} of {Math.max(totalPages, 1)}
      </span>
      {onPageSizeChange ? (
        <label className="inline-flex items-center gap-1.5">
          <span className="font-semibold">Per page</span>
          <select
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
            className="rk-input !w-auto !py-1 text-xs"
            aria-label="Page size"
          >
            {[10, 25, 50].map((size) => (
              <option key={size} value={size}>{size}</option>
            ))}
          </select>
        </label>
      ) : null}
      <div className="ml-auto flex gap-2">
        <button
          type="button"
          className="rk-btn-secondary rk-btn-sm inline-flex items-center gap-1 disabled:opacity-50"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft size={13} aria-hidden /> Previous
        </button>
        <button
          type="button"
          className="rk-btn-secondary rk-btn-sm inline-flex items-center gap-1 disabled:opacity-50"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          Next <ChevronRight size={13} aria-hidden />
        </button>
      </div>
    </div>
  );
}
