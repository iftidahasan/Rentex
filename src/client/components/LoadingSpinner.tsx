export function LoadingSpinner({ size = 'md', className = '' }: { size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-8 h-8',
    lg: 'w-12 h-12',
  };

  return (
    <div className={`flex items-center justify-center ${className}`} role="status" aria-label="Loading">
      <svg
        className={`${sizeClasses[size]} animate-spin text-primary-600`}
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <circle
          className="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="4"
        />
        <path
          className="opacity-75"
          fill="currentColor"
          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
        />
      </svg>
      <span className="sr-only">Loading...</span>
    </div>
  );
}

/* ========== SKELETON LOADERS ========== */

interface SkeletonProps {
  className?: string;
  style?: preact.CSSProperties;
}

export function Skeleton({ className = '', style }: SkeletonProps) {
  return <div className={`animate-pulse rounded bg-ink-200 dark:bg-ink-700 ${className}`} style={style} aria-hidden="true" />;
}

export function ModalSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-4 py-4" aria-busy="true" aria-label="Loading details">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {Array.from({ length: rows }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full rounded-lg" />
        ))}
      </div>
      <Skeleton className="h-24 w-full rounded-lg" />
    </div>
  );
}

export function SkeletonText({ lines = 1, className = '' }: { lines?: number; className?: string }) {
  return (
    <div className={`space-y-2 ${className}`} aria-hidden="true">
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className="h-4 w-full" />
      ))}
    </div>
  );
}

export function SkeletonTitle({ className = '' }: { className?: string }) {
  return <Skeleton className={`h-6 w-3/4 ${className}`} />;
}

export function SkeletonCard({ className = '' }: { className?: string }) {
  return <Skeleton className={`h-20 ${className}`} />;
}

export function SkeletonTable({ rows = 5, columns = 6 }: { rows?: number; columns?: number }) {
  return (
    <div className="table-container" aria-hidden="true">
      <table className="table">
        <thead>
          <tr>
            {Array.from({ length: columns }).map((_, i) => (
              <th key={i}><Skeleton className="h-4 w-24" /></th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }).map((_, row) => (
            <tr key={row}>
              {Array.from({ length: columns }).map((_, col) => (
                <td key={col}><Skeleton className="h-5 w-20" /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SkeletonStatCard({ className = '' }: { className?: string }) {
  return (
    <div className={`stat-card ${className}`} aria-hidden="true">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Skeleton className="h-3 w-24 mb-2" />
          <Skeleton className="h-8 w-32 mb-2" />
          <Skeleton className="h-3 w-20" />
        </div>
        <Skeleton className="p-2.5 rounded-xl w-10 h-10 flex-shrink-0" />
      </div>
    </div>
  );
}

export function SkeletonDashboard() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="page-header">
        <SkeletonTitle className="w-48" />
        <SkeletonText lines={1} className="w-64" />
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <SkeletonStatCard key={i} />
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card lg:col-span-2 p-6">
          <div className="flex items-center justify-between mb-5">
            <SkeletonTitle className="w-48" />
            <SkeletonText lines={1} className="w-40" />
          </div>
          <div className="h-52 flex items-end gap-1 sm:gap-3 pt-4 border-b border-gray-200 dark:border-gray-700 pb-2">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="flex-1 min-w-0 flex flex-col items-center h-full justify-end">
                <div className="w-full flex items-end justify-center gap-0.5 sm:gap-1 h-40">
                  <Skeleton className="w-2 sm:w-3.5 rounded-t" style={{ height: `${20 + Math.random() * 60}%` }} />
                  <Skeleton className="w-2 sm:w-3.5 rounded-t" style={{ height: `${10 + Math.random() * 50}%` }} />
                </div>
                <Skeleton className="text-[10px] sm:text-[11px] w-16 mt-1.5" />
              </div>
            ))}
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <SkeletonTitle className="w-36" />
          </div>
          <div className="space-y-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-20" />
                </div>
                <div className="w-full h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                  <Skeleton className="h-full rounded-full" style={{ width: `${30 + Math.random() * 60}%` }} />
                </div>
                <Skeleton className="h-3 w-28" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Follow-up + Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <div className="p-5 border-b border-gray-200 dark:border-gray-700">
            <SkeletonTitle className="w-48" />
          </div>
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <Skeleton className="h-4 w-32 mb-1" />
                  <Skeleton className="h-3 w-48" />
                </div>
                <div className="text-right flex-shrink-0">
                  <Skeleton className="h-5 w-24 mb-1" />
                  <Skeleton className="h-4 w-16" />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="p-5 border-b border-gray-200 dark:border-gray-700">
            <SkeletonTitle className="w-36" />
          </div>
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-4 w-16 rounded-full" />
                    <Skeleton className="h-4 w-28" />
                  </div>
                  <Skeleton className="h-3 w-40 mt-1" />
                </div>
                <Skeleton className="h-5 w-20" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="card">
        <div className="p-5 border-b border-gray-200 dark:border-gray-700">
          <SkeletonTitle className="w-32" />
        </div>
        <div className="p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="p-4 rounded-lg border border-gray-200 dark:border-gray-700 animate-pulse">
                <div className="flex items-center gap-3">
                  <Skeleton className="p-2 rounded-lg w-10 h-10" />
                  <div>
                    <Skeleton className="h-4 w-24 mb-1" />
                    <Skeleton className="h-3 w-28" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function SkeletonInvoices() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading invoices">
      <div className="page-header">
        <SkeletonTitle className="w-32" />
        <Skeleton className="h-10 w-32" />
      </div>

      <div className="card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      </div>

      <div className="card">
        <SkeletonTable rows={8} columns={9} />
      </div>
    </div>
  );
}

export function SkeletonTenants() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading tenants">
      <div className="page-header">
        <SkeletonTitle className="w-24" />
        <Skeleton className="h-10 w-32" />
      </div>

      <div className="card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      </div>

      <div className="card">
        <SkeletonTable rows={8} columns={6} />
      </div>
    </div>
  );
}

export function SkeletonPayments() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading payments">
      <div className="page-header">
        <SkeletonTitle className="w-24" />
        <Skeleton className="h-10 w-32" />
      </div>

      <div className="card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      </div>

      <div className="card">
        <SkeletonTable rows={8} columns={9} />
      </div>
    </div>
  );
}

export function SkeletonProperties() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading properties">
      <div className="page-header">
        <div>
          <SkeletonTitle className="w-48" />
          <SkeletonText lines={1} className="w-64 mt-0.5" />
        </div>
        <Skeleton className="h-10 w-48" />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 card">
          <div className="p-4 border-b border-gray-200 dark:border-gray-700">
            <SkeletonTitle className="w-24" />
          </div>
          <div className="divide-y divide-gray-200 dark:divide-gray-700">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="p-4 animate-pulse">
                <Skeleton className="h-4 w-3/4 mb-1" />
                <Skeleton className="h-3 w-1/2 mb-1" />
                <Skeleton className="h-3 w-2/3 mb-2" />
                <div className="flex gap-2">
                  <Skeleton className="h-5 w-20 rounded-full" />
                  <Skeleton className="h-5 w-16 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-2 card">
          <div className="p-4 border-b border-gray-200 dark:border-gray-700">
            <SkeletonTitle className="w-48" />
          </div>
          <div className="p-4">
            <div className="grid gap-4 md:grid-cols-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg space-y-3 animate-pulse">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Skeleton className="h-4 w-32 mb-1" />
                      <Skeleton className="h-3 w-40" />
                    </div>
                    <div className="text-right">
                      <Skeleton className="h-4 w-24 mb-1" />
                      <div className="w-28 h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden mt-1">
                        <Skeleton className="h-full rounded-full" style={{ width: `${40 + Math.random() * 50}%` }} />
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-gray-800">
                    <Skeleton className="h-5 w-20" />
                    <div className="flex gap-1">
                      <Skeleton className="h-6 w-6 rounded" />
                      <Skeleton className="h-6 w-6 rounded" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SkeletonUnits() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading units">
      <div className="page-header">
        <SkeletonTitle className="w-32" />
        <div className="flex gap-2">
          <Skeleton className="h-10 w-24" />
          <Skeleton className="h-10 w-24" />
        </div>
      </div>

      <div className="card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      </div>

      <div className="card">
        <SkeletonTable rows={8} columns={7} />
      </div>
    </div>
  );
}

export function SkeletonReports() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading reports">
      <div className="page-header">
        <SkeletonTitle className="w-24" />
      </div>

      <div className="card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-6">
          <div className="flex items-center justify-between mb-5">
            <SkeletonTitle className="w-48" />
          </div>
          <div className="h-64 bg-gray-50 dark:bg-gray-800 rounded-lg animate-pulse" />
        </div>
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <SkeletonTitle className="w-36" />
          </div>
          <SkeletonTable rows={6} columns={5} />
        </div>
      </div>
    </div>
  );
}

export function SkeletonExpenses() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading expenses">
      <div className="page-header">
        <SkeletonTitle className="w-24" />
        <Skeleton className="h-10 w-32" />
      </div>

      <div className="card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      </div>

      <div className="card">
        <SkeletonTable rows={8} columns={7} />
      </div>
    </div>
  );
}

export function SkeletonAgreements() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading agreements">
      <div className="page-header">
        <SkeletonTitle className="w-32" />
        <Skeleton className="h-10 w-32" />
      </div>

      <div className="card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      </div>

      <div className="card">
        <SkeletonTable rows={8} columns={8} />
      </div>
    </div>
  );
}

export function SkeletonSettings() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading settings">
      <div className="page-header">
        <SkeletonTitle className="w-24" />
      </div>

      <div className="card p-6">
        <SkeletonTitle className="w-32 mb-6" />
        <div className="space-y-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between p-4 border border-gray-200 dark:border-gray-700 rounded-lg animate-pulse">
              <div>
                <Skeleton className="h-4 w-32 mb-1" />
                <Skeleton className="h-3 w-48" />
              </div>
              <Skeleton className="h-6 w-24 rounded-lg" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SkeletonOccupancy() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading occupancy dashboard">
      <div className="page-header">
        <SkeletonTitle className="w-48" />
        <SkeletonText lines={1} className="w-64 mt-0.5" />
      </div>

      {/* Summary cards skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <SkeletonStatCard key={i} />
        ))}
      </div>

      {/* Filters skeleton */}
      <div className="card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      </div>

      {/* Unit cards grid skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="card p-4 animate-pulse space-y-3">
            <Skeleton className="h-6 w-24" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}

/* Generic page skeleton for any page */
export function PageSkeleton({ variant = 'default' }: { variant?: 'default' | 'dashboard' | 'invoices' | 'tenants' | 'payments' | 'properties' | 'units' | 'reports' | 'expenses' | 'agreements' | 'settings' | 'occupancy' }) {
  switch (variant) {
    case 'dashboard': return <SkeletonDashboard />;
    case 'invoices': return <SkeletonInvoices />;
    case 'tenants': return <SkeletonTenants />;
    case 'payments': return <SkeletonPayments />;
    case 'properties': return <SkeletonProperties />;
    case 'units': return <SkeletonUnits />;
    case 'reports': return <SkeletonReports />;
    case 'expenses': return <SkeletonExpenses />;
    case 'agreements': return <SkeletonAgreements />;
    case 'settings': return <SkeletonSettings />;
    case 'occupancy': return <SkeletonOccupancy />;
    default: return <SkeletonDashboard />;
  }
}