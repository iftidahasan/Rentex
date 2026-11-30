import { useState, useEffect } from 'preact/hooks';
import { reportApi } from '../utils/api';
import {
  formatCurrency,
  formatCompactCurrency,
  formatDate,
  getCurrentDateInDhaka,
  getDhakaDaysAgo,
} from '../../shared/utils';
import { showToast } from '../components/Toaster';
import { PageSkeleton } from '../components/LoadingSpinner';

interface DashboardMetrics {
  totalProperties: number;
  totalBuildings: number;
  totalUnits: number;
  occupiedUnits: number;
  vacantUnits: number;
  occupancyRate: number;
  rentExpected: number;
  rentBilled: number;
  paymentsCollected: number;
  outstandingBalance: number;
  expenses: number;
  netOperatingIncome: number;
}

interface ActivityItem {
  id: string;
  kind: 'payment' | 'expense';
  title: string;
  subtitle: string;
  amount_paisa: number;
  event_date: string;
  status: string;
}

interface DueInvoice {
  id: string;
  billing_period_start: string;
  due_date: string;
  total_paisa: number;
  paid_paisa: number;
  outstanding_paisa: number;
  status: string;
  tenant_name: string;
  tenant_phone: string;
  unit_number: string;
  building_name: string;
  property_name: string;
}

interface MonthlyTrendItem {
  month: number;
  label: string;
  billed: number;
  collected: number;
  expenses: number;
}

interface PropertyBreakdownItem {
  id: string;
  name: string;
  property_type: string;
  total_units: number;
  occupied_units: number;
  active_monthly_rent_paisa: number;
}

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

function daysFromToday(date: string) {
  const today = getCurrentDateInDhaka();
  return Math.round((Date.parse(date.slice(0, 10)) - Date.parse(today)) / 86400000);
}

function statusTone(status: string) {
  switch (status) {
    case 'paid':
      return 'badge-success';
    case 'partial':
      return 'badge-warning';
    case 'overdue':
      return 'badge-danger';
    case 'draft':
      return 'badge-gray';
    default:
      return 'badge-info';
  }
}

export function DashboardPage() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [recentActivity, setRecentActivity] = useState<ActivityItem[]>([]);
  const [dueInvoices, setDueInvoices] = useState<DueInvoice[]>([]);
  const [monthlyTrend, setMonthlyTrend] = useState<MonthlyTrendItem[]>([]);
  const [propertyBreakdown, setPropertyBreakdown] = useState<PropertyBreakdownItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState({
    startDate: getDhakaDaysAgo(30),
    endDate: getCurrentDateInDhaka(),
  });

  const loadMetrics = async () => {
    try {
      setLoading(true);
      const response = await reportApi.getDashboardMetrics(dateRange.startDate, dateRange.endDate);
      if (response.success && response.data) {
        setMetrics(response.data.metrics);
        setRecentActivity(response.data.recentActivity || []);
        setDueInvoices(response.data.dueInvoices || []);
        setMonthlyTrend(response.data.monthlyTrend || []);
        setPropertyBreakdown(response.data.propertyBreakdown || []);
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to load dashboard', message: error.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMetrics();
  }, [dateRange.startDate, dateRange.endDate]);

  const maxTrendValue = Math.max(
    1,
    ...monthlyTrend.map((m) => Math.max(m.billed, m.collected, m.expenses))
  );

  const collectionRate = metrics && metrics.rentBilled > 0
    ? Math.min(100, Math.round((metrics.paymentsCollected / metrics.rentBilled) * 100))
    : 0;

  if (loading) {
    return <PageSkeleton variant="dashboard" />;
  }

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Portfolio overview</h1>
          <p className="page-subtitle">
            Live figures in BDT · Asia/Dhaka business dates
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-ink-200 bg-white p-1 shadow-xs dark:border-ink-800 dark:bg-ink-900">
          <span className="hidden pl-2 text-[11px] font-semibold uppercase tracking-wider text-ink-400 sm:inline">
            Period
          </span>
          <input
            id="dashStartDate"
            type="date"
            aria-label="From date"
            className="input input-sm w-[132px] border-0 bg-transparent px-2 shadow-none focus:ring-0 dark:bg-transparent"
            value={dateRange.startDate}
            onChange={(e: Event) => setDateRange((prev) => ({ ...prev, startDate: (e.currentTarget as HTMLInputElement).value }))}
          />
          <span className="text-ink-300 dark:text-ink-600">—</span>
          <input
            id="dashEndDate"
            type="date"
            aria-label="To date"
            className="input input-sm w-[132px] border-0 bg-transparent px-2 shadow-none focus:ring-0 dark:bg-transparent"
            value={dateRange.endDate}
            onChange={(e: Event) => setDateRange((prev) => ({ ...prev, endDate: (e.currentTarget as HTMLInputElement).value }))}
          />
        </div>
      </div>

      {/* Primary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="stat-card">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="stat-label">Collected</p>
              <p className="stat-value">{formatCurrency(metrics?.paymentsCollected ?? 0)}</p>
            </div>
            <span className="stat-icon"><WalletIcon /></span>
          </div>
          <div className="mt-3">
            <div className="progress">
              <div className="progress-bar" style={{ width: `${collectionRate}%` }} />
            </div>
            <p className="stat-hint">{collectionRate}% of {formatCompactCurrency(metrics?.rentBilled ?? 0)} billed</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="stat-label">Outstanding dues</p>
              <p className={`stat-value ${(metrics?.outstandingBalance ?? 0) > 0 ? 'text-amber-700 dark:text-amber-400' : ''}`}>
                {formatCurrency(metrics?.outstandingBalance ?? 0)}
              </p>
            </div>
            <span className={`stat-icon ${(metrics?.outstandingBalance ?? 0) > 0 ? 'bg-amber-50 text-amber-600 ring-amber-600/15 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-400/20' : ''}`}>
              <AlertIcon />
            </span>
          </div>
          <p className="stat-hint mt-3">
            {dueInvoices.length > 0 ? `${dueInvoices.length} open invoice${dueInvoices.length === 1 ? '' : 's'} to follow up` : 'All issued invoices settled'}
          </p>
        </div>

        <div className="stat-card">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="stat-label">Occupancy</p>
              <p className="stat-value">{(metrics?.occupancyRate ?? 0).toFixed(1)}%</p>
            </div>
            <span className="stat-icon"><GridIcon /></span>
          </div>
          <p className="stat-hint mt-3">
            {metrics?.occupiedUnits ?? 0} occupied · {metrics?.vacantUnits ?? 0} vacant of {metrics?.totalUnits ?? 0} units
          </p>
        </div>

        <div className="stat-card">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="stat-label">Net operating cash</p>
              <p className={`stat-value ${(metrics?.netOperatingIncome ?? 0) < 0 ? 'text-red-600 dark:text-red-400' : ''}`}>
                {formatCurrency(metrics?.netOperatingIncome ?? 0)}
              </p>
            </div>
            <span className="stat-icon"><TrendIcon /></span>
          </div>
          <p className="stat-hint mt-3">Collected minus recorded expenses</p>
        </div>
      </div>

      {/* Secondary metrics */}
      <div className="grid grid-cols-2 divide-y divide-ink-200 overflow-hidden rounded-xl border border-ink-200/90 bg-white shadow-card dark:divide-ink-800 dark:border-ink-800 dark:bg-ink-900 sm:grid-cols-4 sm:divide-y-0 sm:divide-x">
        {[
          { label: 'Rent billed', value: formatCurrency(metrics?.rentBilled ?? 0), hint: 'In selected period' },
          { label: 'Monthly run rate', value: formatCurrency(metrics?.rentExpected ?? 0), hint: 'Active agreements' },
          { label: 'Portfolio', value: `${metrics?.totalProperties ?? 0} properties`, hint: `${metrics?.totalBuildings ?? 0} buildings · ${metrics?.totalUnits ?? 0} units` },
          { label: 'Expenses', value: formatCurrency(metrics?.expenses ?? 0), hint: 'Recorded operating spend' },
        ].map((item) => (
          <div key={item.label} className="px-4 py-3.5">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-400 dark:text-ink-500">{item.label}</p>
            <p className="mt-1 truncate text-[15px] font-semibold tabular-nums text-ink-900 dark:text-white">{item.value}</p>
            <p className="mt-0.5 truncate text-[11.5px] text-ink-400 dark:text-ink-500">{item.hint}</p>
          </div>
        ))}
      </div>

      {/* Chart + occupancy */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <div className="card-header">
            <div>
              <h2 className="card-title">Billed vs collected</h2>
              <p className="card-subtitle">Invoice billing and posted payments by month</p>
            </div>
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5 text-[11.5px] text-ink-500 dark:text-ink-400">
                <span className="h-2 w-2 rounded-sm bg-ink-300 dark:bg-ink-600" /> Billed
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11.5px] text-ink-500 dark:text-ink-400">
                <span className="h-2 w-2 rounded-sm bg-brand-600 dark:bg-brand-500" /> Collected
              </span>
            </div>
          </div>
          <div className="card-body pt-5">
            {monthlyTrend.length === 0 ? (
              <p className="py-16 text-center text-[13px] text-ink-500 dark:text-ink-400">No billing history yet.</p>
            ) : (
              <div className="relative h-[196px] pl-11">
                {/* Y axis */}
                <div className="absolute inset-y-0 left-0 flex w-10 flex-col justify-between pb-0.5 text-right text-[10px] tabular-nums text-ink-400 dark:text-ink-500">
                  {[1, 0.75, 0.5, 0.25, 0].map((ratio) => (
                    <span key={ratio} className="-translate-y-1.5">{formatCompactCurrency(maxTrendValue * ratio)}</span>
                  ))}
                </div>
                {/* Grid */}
                <div className="absolute inset-y-0 left-11 right-0 flex flex-col justify-between" aria-hidden="true">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-px w-full bg-ink-100 dark:bg-ink-800" />
                  ))}
                </div>
                {/* Bars */}
                <div className="relative flex h-full items-end gap-1 sm:gap-2">
                  {monthlyTrend.map((m) => {
                    const billedPct = Math.max(2, Math.round((m.billed / maxTrendValue) * 100));
                    const collectedPct = Math.max(2, Math.round((m.collected / maxTrendValue) * 100));
                    return (
                      <div key={m.month} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end">
                        <div className="flex h-full w-full items-end justify-center gap-[3px]">
                          <div
                            className="w-[7px] rounded-t-[3px] bg-ink-300 transition-colors group-hover:bg-ink-400 dark:bg-ink-600 dark:group-hover:bg-ink-500 sm:w-2.5"
                            style={{ height: `${billedPct}%` }}
                            title={`${m.label} billed: ${formatCompactCurrency(m.billed)}`}
                          />
                          <div
                            className="w-[7px] rounded-t-[3px] bg-brand-600 transition-colors group-hover:bg-brand-700 dark:bg-brand-500 dark:group-hover:bg-brand-400 sm:w-2.5"
                            style={{ height: `${collectedPct}%` }}
                            title={`${m.label} collected: ${formatCompactCurrency(m.collected)}`}
                          />
                        </div>
                        <span className="mt-2 w-full truncate text-center text-[10.5px] text-ink-400 dark:text-ink-500">
                          {m.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Occupancy</h2>
              <p className="card-subtitle">Across all properties</p>
            </div>
            <a href="/properties" className="btn-link">Manage</a>
          </div>
          <div className="card-body">
            <div className="flex items-center gap-5">
              <div className="relative h-[104px] w-[104px] flex-shrink-0">
                <svg viewBox="0 0 96 96" className="h-full w-full -rotate-90" aria-hidden="true">
                  <circle cx="48" cy="48" r="40" fill="none" strokeWidth="8" className="stroke-ink-100 dark:stroke-ink-800" />
                  <circle
                    cx="48"
                    cy="48"
                    r="40"
                    fill="none"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={`${(2 * Math.PI * 40 * (metrics?.occupancyRate ?? 0)) / 100} ${2 * Math.PI * 40}`}
                    className="stroke-brand-600 transition-all duration-500 dark:stroke-brand-500"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[20px] font-semibold tabular-nums leading-6 text-ink-900 dark:text-white">
                    {(metrics?.occupancyRate ?? 0).toFixed(0)}%
                  </span>
                  <span className="text-[10px] uppercase tracking-wider text-ink-400">occupied</span>
                </div>
              </div>
              <div className="min-w-0 flex-1 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] text-ink-500 dark:text-ink-400">Occupied</span>
                  <span className="text-[12.5px] font-medium tabular-nums text-ink-900 dark:text-white">{metrics?.occupiedUnits ?? 0}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] text-ink-500 dark:text-ink-400">Vacant</span>
                  <span className="text-[12.5px] font-medium tabular-nums text-ink-900 dark:text-white">{metrics?.vacantUnits ?? 0}</span>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-ink-100 pt-2.5 dark:border-ink-800">
                  <span className="text-[12.5px] text-ink-500 dark:text-ink-400">Total units</span>
                  <span className="text-[12.5px] font-medium tabular-nums text-ink-900 dark:text-white">{metrics?.totalUnits ?? 0}</span>
                </div>
              </div>
            </div>

            <div className="mt-5 space-y-3.5">
              {propertyBreakdown.slice(0, 4).map((prop) => {
                const pct = prop.total_units > 0 ? Math.round((prop.occupied_units / prop.total_units) * 100) : 0;
                return (
                  <div key={prop.id}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-2">
                      <span className="truncate text-[12.5px] font-medium text-ink-800 dark:text-ink-200">{prop.name}</span>
                      <span className="flex-shrink-0 text-[11px] tabular-nums text-ink-400">
                        {prop.occupied_units}/{prop.total_units} · {pct}%
                      </span>
                    </div>
                    <div className="progress">
                      <div className="progress-bar" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
              {propertyBreakdown.length === 0 && (
                <p className="py-4 text-center text-[12.5px] text-ink-500 dark:text-ink-400">No properties added yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Follow-up + activity */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="card overflow-hidden">
          <div className="card-header">
            <div>
              <h2 className="card-title">Needs follow-up</h2>
              <p className="card-subtitle">Open dues eligible for collection or WhatsApp reminder</p>
            </div>
            <a href="/invoices" className="btn-link flex-shrink-0">View all</a>
          </div>
          <div className="divide-y divide-ink-100 dark:divide-ink-800">
            {dueInvoices.slice(0, 5).map((inv) => {
              const days = daysFromToday(inv.due_date);
              return (
                <div key={inv.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="avatar h-8 w-8 flex-shrink-0">{initials(inv.tenant_name)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-ink-900 dark:text-white">{inv.tenant_name}</p>
                    <p className="truncate text-[11.5px] text-ink-500 dark:text-ink-400">
                      {inv.property_name} · {inv.unit_number}
                      <span className="mx-1.5 text-ink-300 dark:text-ink-600">·</span>
                      {days < 0 ? `${Math.abs(days)}d overdue` : days === 0 ? 'Due today' : `Due in ${days}d`}
                    </p>
                  </div>
                  <div className="flex flex-shrink-0 flex-col items-end gap-1">
                    <span className="text-[13px] font-semibold tabular-nums text-ink-900 dark:text-white">
                      {formatCurrency(inv.outstanding_paisa)}
                    </span>
                    <span className={`${statusTone(inv.status)} capitalize`}>{inv.status}</span>
                  </div>
                </div>
              );
            })}
            {dueInvoices.length === 0 && (
              <div className="px-5 py-10 text-center">
                <p className="text-[13px] font-medium text-ink-700 dark:text-ink-200">Nothing outstanding</p>
                <p className="mt-1 text-[12px] text-ink-500 dark:text-ink-400">All issued invoices are settled.</p>
              </div>
            )}
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="card-header">
            <div>
              <h2 className="card-title">Recent activity</h2>
              <p className="card-subtitle">Latest posted payments and recorded expenses</p>
            </div>
            <a href="/payments" className="btn-link flex-shrink-0">Payments</a>
          </div>
          <div className="divide-y divide-ink-100 dark:divide-ink-800">
            {recentActivity.slice(0, 5).map((item) => (
              <div key={`${item.kind}-${item.id}`} className="flex items-center gap-3 px-5 py-3">
                <span
                  className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg ${
                    item.kind === 'payment'
                      ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'
                      : 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400'
                  }`}
                >
                  {item.kind === 'payment' ? <ArrowDownIcon /> : <ArrowUpIcon />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-ink-900 dark:text-white">{item.title}</p>
                  <p className="truncate text-[11.5px] text-ink-500 dark:text-ink-400">
                    {item.kind === 'payment' ? paymentMethodLabel(item.subtitle) : item.subtitle}
                    <span className="mx-1.5 text-ink-300 dark:text-ink-600">·</span>
                    {formatDate(item.event_date)}
                  </p>
                </div>
                <span
                  className={`flex-shrink-0 text-[13px] font-semibold tabular-nums ${
                    item.kind === 'payment' ? 'text-emerald-700 dark:text-emerald-400' : 'text-ink-700 dark:text-ink-300'
                  }`}
                >
                  {item.kind === 'payment' ? '+' : '−'}{formatCurrency(item.amount_paisa)}
                </span>
              </div>
            ))}
            {recentActivity.length === 0 && (
              <div className="px-5 py-10 text-center">
                <p className="text-[13px] font-medium text-ink-700 dark:text-ink-200">No activity yet</p>
                <p className="mt-1 text-[12px] text-ink-500 dark:text-ink-400">Payments and expenses will appear here.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Shortcuts */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <QuickActionLink href="/properties" icon={BuildingIcon} label="Properties & owners" description="Portfolio and buildings" />
        <QuickActionLink href="/units" icon={DoorIcon} label="Units & floors" description="Configure rentable units" />
        <QuickActionLink href="/tenants" icon={UsersIcon} label="Tenants" description="Register and manage tenants" />
        <QuickActionLink href="/invoices" icon={InvoiceIcon} label="Rent & reminders" description="Generate rent, send WhatsApp" />
      </div>
    </div>
  );
}

function paymentMethodLabel(method: string) {
  switch (method) {
    case 'cash': return 'Cash';
    case 'bank': return 'Bank transfer';
    case 'bkash': return 'bKash';
    case 'nagad': return 'Nagad';
    default: return method.charAt(0).toUpperCase() + method.slice(1);
  }
}

function QuickActionLink({ href, icon: Icon, label, description }: { href: string; icon: any; label: string; description: string }) {
  return (
    <a
      href={href}
      className="group flex items-center gap-3 rounded-xl border border-ink-200/90 bg-white p-3.5 shadow-card transition-all hover:border-ink-300 hover:shadow-md dark:border-ink-800 dark:bg-ink-900 dark:hover:border-ink-700"
    >
      <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-ink-50 text-ink-500 ring-1 ring-inset ring-ink-200/70 transition-colors group-hover:bg-brand-50 group-hover:text-brand-700 group-hover:ring-brand-600/15 dark:bg-ink-800 dark:text-ink-300 dark:ring-ink-700">
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium text-ink-900 dark:text-white">{label}</span>
        <span className="block truncate text-[11.5px] text-ink-500 dark:text-ink-400">{description}</span>
      </span>
      <ChevronRightIcon className="h-4 w-4 flex-shrink-0 text-ink-300 transition-colors group-hover:text-ink-500 dark:text-ink-600" />
    </a>
  );
}

/* ============ ICONS ============ */
function IconBase({ className, children }: { className?: string; children: any }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth={1.7} viewBox="0 0 24 24" aria-hidden="true">
      {children}
    </svg>
  );
}

function BuildingIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 21h16.5M4.5 21V5.25A1.25 1.25 0 015.75 4h7.5a1.25 1.25 0 011.25 1.25V21M14.5 21V9.5h3.75A1.25 1.25 0 0119.5 10.75V21M8 8h1.5M8 11.5h1.5M8 15h1.5M11.5 8H13M11.5 11.5H13M11.5 15H13" />
    </IconBase>
  );
}

function DoorIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 21h16M6 21V4.75A1.25 1.25 0 017.25 3.5h9.5A1.25 1.25 0 0118 4.75V21M14 12h.01" />
    </IconBase>
  );
}

function UsersIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.5v-1.25a4.25 4.25 0 00-4.25-4.25h-2.5A4.25 4.25 0 004 18.25v1.25M12 7.25a3.25 3.25 0 11-6.5 0 3.25 3.25 0 016.5 0zM20 19.5v-1.25a4.25 4.25 0 00-3.2-4.12M15.2 4.15a3.25 3.25 0 010 6.2" />
    </IconBase>
  );
}

function InvoiceIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M14.25 3.75H7.5A1.75 1.75 0 005.75 5.5v13A1.75 1.75 0 007.5 20.25h9a1.75 1.75 0 001.75-1.75V7.5l-4-3.75zM14 3.75V7.5h4.25M9 12.75h.01M12 12.75h.01M15 12.75h.01M9 16h.01M12 16h.01M15 16h.01" />
    </IconBase>
  );
}

function WalletIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 7.5A2.25 2.25 0 016 5.25h12A2.25 2.25 0 0120.25 7.5v9A2.25 2.25 0 0118 18.75H6a2.25 2.25 0 01-2.25-2.25v-9z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 8.25h16.5M16.5 13.5h.008v.008H16.5V13.5z" />
    </IconBase>
  );
}

function GridIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 4.5h6v6h-6v-6zM13.5 4.5h6v6h-6v-6zM4.5 13.5h6v6h-6v-6zM13.5 13.5h6v6h-6v-6z" />
    </IconBase>
  );
}

function AlertIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m0 3.75h.008v.008H12v-.008zM10.34 3.94l-7.1 12.3A1.75 1.75 0 004.76 19h14.48a1.75 1.75 0 001.52-2.76l-7.1-12.3a1.75 1.75 0 00-3.32 0z" />
    </IconBase>
  );
}

function TrendIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 17.25l5.25-5.25 3.75 3.75 7.5-7.5M15.75 8.25h4.5v4.5" />
    </IconBase>
  );
}

function ArrowDownIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m0 0l-5.25-5.25M12 19.5l5.25-5.25" />
    </IconBase>
  );
}

function ArrowUpIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 19.5v-15m0 0L6.75 9.75M12 4.5l5.25 5.25" />
    </IconBase>
  );
}

function ChevronRightIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
    </IconBase>
  );
}
