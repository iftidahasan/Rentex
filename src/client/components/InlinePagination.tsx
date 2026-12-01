interface InlinePaginationProps {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  /** Disable controls while the next page is loading; data stays mounted. */
  busy?: boolean;
  itemLabel?: string;
  className?: string;
}

/**
 * Pagination that lives inside the data card. Changing page only swaps the
 * list rows; the page header, filters and toolbar stay mounted.
 */
export function InlinePagination({
  page,
  pageSize,
  total,
  totalPages,
  onPageChange,
  busy = false,
  itemLabel = 'items',
  className = '',
}: InlinePaginationProps) {
  if (total <= 0) return null;

  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);

  return (
    <div
      className={`flex flex-col gap-2 border-t border-ink-200 px-4 py-3 dark:border-ink-800 sm:flex-row sm:items-center sm:justify-between ${className}`}
    >
      <p className="text-[12px] text-ink-500 dark:text-ink-400" aria-live="polite">
        Showing <span className="font-medium tabular-nums text-ink-700 dark:text-ink-200">{first}–{last}</span> of{' '}
        <span className="font-medium tabular-nums text-ink-700 dark:text-ink-200">{total}</span> {itemLabel}
      </p>
      {totalPages > 1 && (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onPageChange(page - 1)}
            disabled={busy || page <= 1}
            className="btn-secondary btn-sm disabled:cursor-not-allowed disabled:opacity-50"
            aria-label="Previous page"
          >
            <ChevronLeftIcon />
          </button>
          <span className="px-1 text-[12px] tabular-nums text-ink-500 dark:text-ink-400">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            onClick={() => onPageChange(page + 1)}
            disabled={busy || page >= totalPages}
            className="btn-secondary btn-sm disabled:cursor-not-allowed disabled:opacity-50"
            aria-label="Next page"
          >
            <ChevronRightIcon />
          </button>
        </div>
      )}
    </div>
  );
}

function ChevronLeftIcon() {
  return (
    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
    </svg>
  );
}
