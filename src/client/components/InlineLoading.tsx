import { Skeleton, SkeletonStatCard, SkeletonTable } from './LoadingSpinner';

/**
 * Inline (in-place) loading placeholders.
 *
 * These keep the page header, filters and toolbar mounted while data loads,
 * instead of replacing the whole page with a full-page skeleton.
 */

/** Small inline spinner for refetches that keep the current data visible. */
export function InlineRefreshing({ label = 'Updating…' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-500 dark:text-ink-400" role="status" aria-live="polite">
      <span
        className="h-3 w-3 animate-spin rounded-full border-2 border-ink-200 border-t-brand-600 dark:border-ink-700 dark:border-t-brand-400"
        aria-hidden="true"
      />
      {label}
    </span>
  );
}

export function TableSkeleton({ rows = 5, columns = 6 }: { rows?: number; columns?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading table">
      <SkeletonTable rows={rows} columns={columns} />
    </div>
  );
}

export function CardListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-busy="true" aria-label="Loading cards">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card p-4 animate-pulse space-y-3">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-6 w-24" />
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      ))}
    </div>
  );
}

export function KpiCardsSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5" aria-busy="true" aria-label="Loading key figures">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonStatCard key={i} />
      ))}
    </div>
  );
}

export function StatStripSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      className="grid grid-cols-2 divide-y divide-ink-200 overflow-hidden rounded-xl border border-ink-200/90 bg-white shadow-card dark:divide-ink-800 dark:border-ink-800 dark:bg-ink-900 sm:grid-cols-4 sm:divide-y-0 sm:divide-x"
      aria-busy="true"
      aria-label="Loading summary metrics"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="space-y-2 px-4 py-3.5">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3 w-16" />
        </div>
      ))}
    </div>
  );
}

export function ChartPanelSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3" aria-busy="true" aria-label="Loading charts">
      <div className="card space-y-4 p-5 lg:col-span-2">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-64" />
        <Skeleton className="h-[196px] w-full" />
      </div>
      <div className="card space-y-4 p-5">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="mx-auto h-36 w-36 rounded-full" />
        <Skeleton className="mx-auto h-4 w-28" />
      </div>
    </div>
  );
}

export function DataSectionLoading({
  variant = 'table',
  columns = 6,
  rows = 5,
}: {
  variant?: 'table' | 'cards';
  columns?: number;
  rows?: number;
}) {
  if (variant === 'cards') {
    return <CardListSkeleton count={rows} />;
  }
  return <TableSkeleton rows={rows} columns={columns} />;
}
