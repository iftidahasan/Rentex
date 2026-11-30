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

  const statCards = [
    {
      label: 'Portfolio',
      value: `${metrics?.totalProperties ?? 0} Properties`,
      hint: `${metrics?.totalBuildings ?? 0} buildings · ${metrics?.totalUnits ?? 0} units`,
      icon: BuildingIcon,
      color: 'bg-blue-500',
    },
    {
      label: 'Occupancy',
      value: `${metrics?.occupancyRate?.toFixed(1) ?? '0.0'}%`,
      hint: `${metrics?.occupiedUnits ?? 0} occupied · ${metrics?.vacantUnits ?? 0} vacant`,
      icon: HomeIcon,
      color: 'bg-indigo-500',
    },
    {
      label: 'Monthly Run Rate',
      value: formatCurrency(metrics?.rentExpected ?? 0),
      hint: 'Active agreements rent',
      icon: ChartIcon,
      color: 'bg-purple-500',
    },
    {
      label: 'Rent Billed',
      value: formatCurrency(metrics?.rentBilled ?? 0),
      hint: `${formatDate(dateRange.startDate)} to ${formatDate(dateRange.endDate)}`,
      icon: DocumentPlusIcon,
      color: 'bg-emerald-500',
    },
    {
      label: 'Collected',
      value: formatCurrency(metrics?.paymentsCollected ?? 0),
      hint: 'Posted payments in period',
      icon: CheckCircleIcon,
      color: 'bg-teal-500',
    },
    {
      label: 'Outstanding Dues',
      value: formatCurrency(metrics?.outstandingBalance ?? 0),
      hint: `${dueInvoices.length} open invoices`,
      icon: AlertIcon,
      color: (metrics?.outstandingBalance ?? 0) > 0 ? 'bg-amber-500' : 'bg-green-500',
    },
    {
      label: 'Expenses',
      value: formatCurrency(metrics?.expenses ?? 0),
      hint: 'Recorded operating spend',
      icon: CurrencyIcon,
      color: 'bg-orange-500',
    },
    {
      label: 'Net Operating Cash',
      value: formatCurrency(metrics?.netOperatingIncome ?? 0),
      hint: 'Collected minus expenses',
      icon: TrendingIcon,
      color: metrics && metrics.netOperatingIncome >= 0 ? 'bg-green-600' : 'bg-red-600',
    },
  ];

  const maxTrendValue = Math.max(
    1,
    ...monthlyTrend.map((m) => Math.max(m.billed, m.collected, m.expenses))
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="page-header">
          <h1 className="page-title">Dashboard</h1>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="stat-card animate-pulse">
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2 mb-3" />
              <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-3/4 mb-2" />
              <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-2/3" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="page-header flex flex-col sm:flex-row sm:items-center gap-4">
        <div>
          <h1 className="page-title">Portfolio Overview</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Live database figures in BDT · Asia/Dhaka business dates
          </p>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-3 w-full sm:w-auto">
          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 min-w-0">
            <label htmlFor="dashStartDate" className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">From</label>
            <input
              id="dashStartDate"
              type="date"
              className="input w-full sm:w-auto text-sm"
              value={dateRange.startDate}
              onChange={(e: Event) => setDateRange((prev) => ({ ...prev, startDate: (e.currentTarget as HTMLInputElement).value }))}
            />
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 min-w-0">
            <label htmlFor="dashEndDate" className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">To</label>
            <input
              id="dashEndDate"
              type="date"
              className="input w-full sm:w-auto text-sm"
              value={dateRange.endDate}
              onChange={(e: Event) => setDateRange((prev) => ({ ...prev, endDate: (e.currentTarget as HTMLInputElement).value }))}
            />
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, i) => (
          <div key={i} className="stat-card">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="stat-label">{stat.label}</p>
                <p className="stat-value mt-1 truncate text-xl sm:text-2xl">{stat.value}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1.5 truncate">{stat.hint}</p>
              </div>
              <div className={`p-2.5 rounded-xl ${stat.color} text-white flex-shrink-0`}>
                <stat.icon className="w-5 h-5" />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Monthly Collection Chart + Property Occupancy Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card lg:col-span-2 p-4 sm:p-6 overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Monthly Billed vs Collected</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">Actual invoice billing and posted payments across months</p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 text-gray-600 dark:text-gray-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-primary-500" /> Billed
              </span>
              <span className="inline-flex items-center gap-1.5 text-gray-600 dark:text-gray-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Collected
              </span>
            </div>
          </div>
          <div className="h-52 flex items-end gap-1 sm:gap-3 pt-4 border-b border-gray-200 dark:border-gray-700 pb-2">
            {monthlyTrend.map((m) => {
              const billedPct = Math.round((m.billed / maxTrendValue) * 100);
              const collectedPct = Math.round((m.collected / maxTrendValue) * 100);
              return (
                <div key={m.month} className="flex-1 min-w-0 flex flex-col items-center h-full justify-end group">
                  <div className="w-full flex items-end justify-center gap-0.5 sm:gap-1 h-40">
                    <div
                      className="w-2 sm:w-3.5 bg-primary-500/80 dark:bg-primary-400/80 rounded-t transition-all"
                      style={{ height: `${m.billed > 0 ? Math.max(billedPct, 6) : 2}%` }}
                      title={`${m.label} Billed: ${formatCompactCurrency(m.billed)}`}
                    />
                    <div
                      className="w-2 sm:w-3.5 bg-emerald-500 dark:bg-emerald-400 rounded-t transition-all"
                      style={{ height: `${m.collected > 0 ? Math.max(collectedPct, 6) : 2}%` }}
                      title={`${m.label} Collected: ${formatCompactCurrency(m.collected)}`}
                    />
                  </div>
                  <span className="text-[10px] sm:text-[11px] text-gray-500 dark:text-gray-400 mt-1.5 truncate max-w-full">{m.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Property Occupancy</h2>
            <a href="/properties" className="text-xs font-medium text-primary-600 dark:text-primary-400 hover:underline">Manage</a>
          </div>
          <div className="space-y-4">
            {propertyBreakdown.map((prop) => {
              const pct = prop.total_units > 0 ? Math.round((prop.occupied_units / prop.total_units) * 100) : 0;
              return (
                <div key={prop.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-gray-900 dark:text-white truncate">{prop.name}</span>
                    <span className="text-xs text-gray-500 dark:text-gray-400 tabular-nums">
                      {prop.occupied_units}/{prop.total_units} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                    <div className="h-full bg-primary-600 rounded-full transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 tabular-nums">
                    Active rent: {formatCurrency(prop.active_monthly_rent_paisa)}/mo
                  </p>
                </div>
              );
            })}
            {propertyBreakdown.length === 0 && (
              <p className="text-sm text-gray-500 dark:text-gray-400 py-8 text-center">No properties added yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* Follow-up Dues + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <div className="p-5 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Invoices Requiring Follow-Up</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">Open dues eligible for payment collection or WhatsApp reminder</p>
            </div>
            <a href="/invoices" className="text-sm text-primary-600 dark:text-primary-400 hover:underline">Open Invoices</a>
          </div>
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {dueInvoices.map((inv) => (
              <div key={inv.id} className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-gray-900 dark:text-white truncate">{inv.tenant_name}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                    {inv.property_name} · Unit {inv.unit_number} · Due {formatDate(inv.due_date)}
                  </p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-semibold text-red-600 dark:text-red-400 tabular-nums">
                    {formatCurrency(inv.outstanding_paisa)}
                  </p>
                  <span className="badge badge-warning capitalize">{inv.status}</span>
                </div>
              </div>
            ))}
            {dueInvoices.length === 0 && (
              <p className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">All issued invoices are settled.</p>
            )}
          </div>
        </div>

        <div className="card">
          <div className="p-5 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Recent Activity</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">Latest posted payments and recorded expenses</p>
            </div>
            <a href="/payments" className="text-sm text-primary-600 dark:text-primary-400 hover:underline">View Payments</a>
          </div>
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {recentActivity.map((item) => (
              <div key={`${item.kind}-${item.id}`} className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`badge ${item.kind === 'payment' ? 'badge-success' : 'badge-warning'}`}>
                      {item.kind === 'payment' ? 'Payment' : 'Expense'}
                    </span>
                    <p className="font-medium text-gray-900 dark:text-white truncate">{item.title}</p>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 truncate">
                    {item.subtitle} · {formatDate(item.event_date)}
                  </p>
                </div>
                <p className={`text-sm font-semibold tabular-nums flex-shrink-0 ${item.kind === 'payment' ? 'text-green-600 dark:text-green-400' : 'text-orange-600 dark:text-orange-400'}`}>
                  {item.kind === 'payment' ? '+' : '-'}{formatCurrency(item.amount_paisa)}
                </p>
              </div>
            ))}
            {recentActivity.length === 0 && (
              <p className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">No financial activity recorded yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="card">
        <div className="p-5 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Quick Actions</h2>
        </div>
        <div className="p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <QuickActionLink href="/properties" icon={BuildingIcon} label="Properties & Owners" description="Manage portfolio & buildings" />
            <QuickActionLink href="/units" icon={HomeIcon} label="Units & Floors" description="Configure rentable units" />
            <QuickActionLink href="/tenants" icon={PlusIcon} label="Tenants" description="Register & manage tenants" />
            <QuickActionLink href="/invoices" icon={DocumentPlusIcon} label="Rent & Reminders" description="Generate rent & WhatsApp alerts" />
          </div>
        </div>
      </div>
    </div>
  );
}

function QuickActionLink({ href, icon: Icon, label, description }: { href: string; icon: any; label: string; description: string }) {
  return (
    <a href={href} className="p-4 rounded-lg border border-gray-200 dark:border-gray-700 hover:border-primary-300 dark:hover:border-primary-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-primary-100 dark:bg-primary-900/30 rounded-lg">
          <Icon className="w-5 h-5 text-primary-600 dark:text-primary-400" />
        </div>
        <div>
          <p className="font-medium text-gray-900 dark:text-white">{label}</p>
          <p className="text-sm text-gray-500 dark:text-gray-400">{description}</p>
        </div>
      </div>
    </a>
  );
}

// Icons
function BuildingIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>;
}

function HomeIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>;
}

function ChartIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>;
}

function CurrencyIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
}

function CheckCircleIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
}

function AlertIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>;
}

function TrendingIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>;
}

function PlusIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>;
}

function DocumentPlusIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v6m0 0H9m3-3l3 3-3 3" /></svg>;
}
