import { useState, useEffect, useMemo, useRef } from 'preact/hooks';
import { reportApi, invoiceApi, paymentApi } from '../utils/api';
import {
  formatCurrency,
  formatCompactCurrency,
  formatDate,
  generateId,
  getCurrentDateInDhaka,
  getDhakaDaysAgo,
} from '../../shared/utils';
import { showToast } from '../components/Toaster';
import { PageSkeleton } from '../components/LoadingSpinner';
import { Modal, FormField, FormGrid, FormSection, FormActions, Input, Select } from '../components/Modal';
import { TenantOnboardingWizard } from '../components/TenantOnboardingWizard';
import { DataSectionLoading, KpiCardsSkeleton, StatStripSkeleton, ChartPanelSkeleton, InlineRefreshing } from '../components/InlineLoading';

interface KPIs {
  totalProperties: number;
  totalBuildings: number;
  totalUnits: number;
  occupiedUnits: number;
  vacantUnits: number;
  maintenanceUnits: number;
  occupancyRate: number;
  collectionRate: number;
  rentExpected: number;
  rentBilled: number;
  paymentsCollected: number;
  outstandingBalance: number;
  expenses: number;
  netOperatingIncome: number;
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
  vacant_units: number;
  maintenance_units: number;
  active_monthly_rent_paisa: number;
}

interface Unit {
  id: string;
  unit_number: string;
  unit_type: string;
  monthly_rent_paisa: number;
  security_deposit_paisa: number;
  occupancy_status: 'vacant' | 'occupied' | 'maintenance';
  floor_id: string;
  floor_label: string;
  floor_order: number;
  building_id: string;
  building_name: string;
  property_id: string;
  property_name: string;
  tenant_id: string | null;
  tenant_name: string | null;
  tenant_phone: string | null;
  agreement_id: string | null;
  start_date: string | null;
  end_date: string | null;
  rent_due_day: number | null;
  has_overdue: number;
}

interface PaymentInvoice {
  id: string;
  tenant_id: string;
  billing_period_start: string;
  billing_period_end: string;
  due_date: string;
  total_paisa: number;
  outstanding_paisa: number;
  tenant_name: string;
  unit_number: string;
  status: string;
}

interface FilterOption {
  id: string;
  name: string;
  property_id?: string;
  building_id?: string;
  building_name?: string;
}

interface Filters {
  propertyId: string;
  buildingId: string;
  floorId: string;
}

interface OverdueInvoice {
  id: string;
  due_date: string;
  total_paisa: number;
  status: string;
  paid_paisa: number;
  outstanding_paisa: number;
  tenant_name: string;
  tenant_phone: string;
  unit_number: string;
  building_name: string;
  property_name: string;
  rent_due_day: number;
}

interface ExpiringAgreement {
  id: string;
  end_date: string;
  monthly_rent_paisa: number;
  tenant_name: string;
  tenant_phone: string;
  unit_number: string;
  building_name: string;
  property_name: string;
}

interface Alerts {
  overdueInvoices: OverdueInvoice[];
  expiringAgreements: ExpiringAgreement[];
  vacantUnits: number;
}

interface CombinedDashboardResponse {
  kpis: KPIs;
  monthlyTrend: MonthlyTrendItem[];
  propertyBreakdown: PropertyBreakdownItem[];
  units: Unit[];
  filters: {
    properties: FilterOption[];
    buildings: FilterOption[];
    floors: FilterOption[];
    applied: Filters;
  };
  alerts: Alerts;
  period: { startDate: string; endDate: string };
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
  const [data, setData] = useState<CombinedDashboardResponse | null>(null);
  const [dataLoading, setDataLoading] = useState(true);
  const [dateRange, setDateRange] = useState({
    startDate: getDhakaDaysAgo(30),
    endDate: getCurrentDateInDhaka(),
  });
  const [filters, setFilters] = useState<Filters>({
    propertyId: '',
    buildingId: '',
    floorId: '',
  });
  const [selectedUnit, setSelectedUnit] = useState<Unit | null>(null);
  const [showUnitDrawer, setShowUnitDrawer] = useState(false);
  const [paymentUnit, setPaymentUnit] = useState<Unit | null>(null);
  const [showOnboardingWizard, setShowOnboardingWizard] = useState(false);
  const [onboardingUnitId, setOnboardingUnitId] = useState<string | null>(null);
  const dashboardRequestId = useRef(0);

  const handleOnboardingSuccess = (result: { tenantId: string; agreementId: string; unitId: string }) => {
    showToast({ type: 'success', title: 'Tenant onboarded successfully' });
    loadData();
  };

  const openOnboardingWizard = (unitId: string) => {
    setOnboardingUnitId(unitId);
    setShowOnboardingWizard(true);
  };

  const loadData = async () => {
    const requestId = ++dashboardRequestId.current;
    try {
      setDataLoading(true);
      const response = await reportApi.getCombinedDashboard({
        ...filters,
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
      });
      if (requestId !== dashboardRequestId.current) return;
      if (response.success && response.data) {
        setData(response.data);
        // Sync applied filters
        setFilters(prev => ({
          ...prev,
          propertyId: response.data.filters.applied.propertyId || '',
          buildingId: response.data.filters.applied.buildingId || '',
          floorId: response.data.filters.applied.floorId || '',
        }));
      }
    } catch (error: any) {
      if (requestId === dashboardRequestId.current) {
        showToast({ type: 'error', title: 'Failed to load dashboard', message: error.message });
      }
    } finally {
      if (requestId === dashboardRequestId.current) setDataLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [dateRange.startDate, dateRange.endDate, filters.propertyId, filters.buildingId, filters.floorId]);

  const handleFilterChange = (key: keyof Filters, value: string) => {
    setFilters(prev => {
      const next = { ...prev, [key]: value };
      if (key === 'propertyId') {
        next.buildingId = '';
        next.floorId = '';
      } else if (key === 'buildingId') {
        next.floorId = '';
      }
      return next;
    });
  };

  const handleResetFilters = () => {
    setFilters({ propertyId: '', buildingId: '', floorId: '' });
  };

  const openUnitDrawer = (unit: Unit) => {
    setSelectedUnit(unit);
    setShowUnitDrawer(true);
  };

  const visibleBuildings = filters.propertyId
    ? data?.filters.buildings.filter(b => b.property_id === filters.propertyId) ?? []
    : data?.filters.buildings ?? [];

  const visibleFloors = filters.buildingId
    ? data?.filters.floors.filter(f => f.building_id === filters.buildingId) ?? []
    : filters.propertyId
      ? data?.filters.floors.filter(f => f.property_id === filters.propertyId) ?? []
      : data?.filters.floors ?? [];

  const hasActiveFilters = filters.propertyId || filters.buildingId || filters.floorId;

  // Group units by floor for floor-wise grid
  const unitsByFloor = useMemo(() => {
    if (!data?.units) return new Map<string, Unit[]>();
    const map = new Map<string, Unit[]>();
    for (const unit of data.units) {
      const key = `${unit.floor_id}|${unit.floor_label}|${unit.building_name}|${unit.floor_order}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(unit);
    }
    // Sort floors by building, then floor_order
    return new Map([...map.entries()].sort((a, b) => {
      const aOrder = a[1][0].floor_order;
      const bOrder = b[1][0].floor_order;
      const aBuilding = a[1][0].building_name;
      const bBuilding = b[1][0].building_name;
      if (aBuilding !== bBuilding) return aBuilding.localeCompare(bBuilding);
      return aOrder - bOrder;
    }));
  }, [data?.units]);

  const maxTrendValue = Math.max(
    1,
    ...(data?.monthlyTrend.map(m => Math.max(m.billed, m.collected, m.expenses)) ?? [1])
  );

  if (dataLoading && !data) {
    return <PageSkeleton variant="dashboard" />;
  }

  const kpis = data?.kpis;
  const occupancyRate = kpis?.occupancyRate ?? 0;
  const collectionRate = kpis?.collectionRate ?? 0;

  return (
    <div className="space-y-6" aria-busy={dataLoading || undefined}>
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Portfolio overview</h1>
          <p className="page-subtitle">
            Live figures in BDT · Asia/Dhaka business dates
          </p>
        </div>

        <div className="flex w-full flex-col items-start gap-3 sm:w-auto sm:flex-row sm:items-center">
          <div className="grid w-full grid-cols-1 gap-2.5 rounded-xl border border-ink-200/90 bg-white p-3 shadow-card dark:border-ink-800 dark:bg-ink-900 sm:flex sm:w-auto sm:flex-row sm:items-center sm:gap-1 sm:rounded-lg sm:p-1 sm:shadow-xs sm:focus-within:border-brand-500 sm:focus-within:ring-[3px] sm:focus-within:ring-brand-500/15">
            <span className="hidden pl-2 text-[11px] font-semibold uppercase tracking-wider text-ink-400 sm:inline">
              Period
            </span>
            <div className="form-group sm:w-auto">
              <label htmlFor="dashStartDate" className="label sm:hidden">From</label>
              <input
                id="dashStartDate"
                type="date"
                aria-label="From date"
                className="input sm:h-8 sm:w-[144px] sm:border-0 sm:bg-transparent sm:px-2 sm:text-[12.5px] sm:leading-4 sm:shadow-none sm:focus:ring-0 sm:dark:bg-transparent"
                value={dateRange.startDate}
                onChange={(e: Event) => setDateRange(prev => ({ ...prev, startDate: (e.currentTarget as HTMLInputElement).value }))}
              />
            </div>
            <span className="hidden flex-shrink-0 text-ink-300 dark:text-ink-600 sm:inline">—</span>
            <div className="form-group sm:w-auto">
              <label htmlFor="dashEndDate" className="label sm:hidden">To</label>
              <input
                id="dashEndDate"
                type="date"
                aria-label="To date"
                className="input sm:h-8 sm:w-[144px] sm:border-0 sm:bg-transparent sm:px-2 sm:text-[12.5px] sm:leading-4 sm:shadow-none sm:focus:ring-0 sm:dark:bg-transparent"
                value={dateRange.endDate}
                onChange={(e: Event) => setDateRange(prev => ({ ...prev, endDate: (e.currentTarget as HTMLInputElement).value }))}
              />
            </div>
          </div>

          {dataLoading && <InlineRefreshing label="Updating dashboard…" />}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="btn-secondary self-start sm:self-auto"
            >
              <ResetIcon /> Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Primary KPIs - 5 cards */}
      {dataLoading && !data ? (
        <KpiCardsSkeleton count={5} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard
            label="Properties"
            value={kpis?.totalProperties ?? 0}
            icon={BuildingIcon}
            color="bg-blue-500"
          />
          <StatCard
            label="Buildings"
            value={kpis?.totalBuildings ?? 0}
            icon={BuildingIcon}
            color="bg-indigo-500"
          />
          <StatCard
            label="Total Units"
            value={kpis?.totalUnits ?? 0}
            icon={GridIcon}
            color="bg-brand-600"
          />
          <StatCard
            label="Occupied"
            value={kpis?.occupiedUnits ?? 0}
            icon={OccupiedIcon}
            color="bg-emerald-500"
            trend={`${occupancyRate.toFixed(1)}% occupancy`}
          />
          <StatCard
            label="Vacant"
            value={kpis?.vacantUnits ?? 0}
            icon={VacantIcon}
            color="bg-amber-500"
            trend={kpis?.maintenanceUnits ? `${kpis.maintenanceUnits} maintenance` : undefined}
          />
        </div>
      )}

      {/* Secondary Metrics Strip */}
      {dataLoading && !data ? (
        <StatStripSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-2 divide-y divide-ink-200 overflow-hidden rounded-xl border border-ink-200/90 bg-white shadow-card dark:divide-ink-800 dark:border-ink-800 dark:bg-ink-900 sm:grid-cols-4 sm:divide-y-0 sm:divide-x">
        <div className="px-4 py-3.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-400 dark:text-ink-500">Rent billed</p>
          <p className="mt-1 truncate text-[15px] font-semibold tabular-nums text-ink-900 dark:text-white">{formatCurrency(kpis?.rentBilled ?? 0)}</p>
          <p className="mt-0.5 truncate text-[11.5px] text-ink-400 dark:text-ink-500">In selected period</p>
        </div>
        <div className="px-4 py-3.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-400 dark:text-ink-500">Monthly run rate</p>
          <p className="mt-1 truncate text-[15px] font-semibold tabular-nums text-ink-900 dark:text-white">{formatCurrency(kpis?.rentExpected ?? 0)}</p>
          <p className="mt-0.5 truncate text-[11.5px] text-ink-400 dark:text-ink-500">Active agreements</p>
        </div>
        <div className="px-4 py-3.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-400 dark:text-ink-500">Collection rate</p>
          <p className="mt-1 truncate text-[15px] font-semibold tabular-nums text-ink-900 dark:text-white">{collectionRate}%</p>
          <p className="mt-0.5 truncate text-[11.5px] text-ink-400 dark:text-ink-500">Of billed amount</p>
        </div>
        <div className="px-4 py-3.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-400 dark:text-ink-500">Net operating cash</p>
          <p className="mt-1 truncate text-[15px] font-semibold tabular-nums text-ink-900 dark:text-white">{formatCurrency(kpis?.netOperatingIncome ?? 0)}</p>
          <p className="mt-0.5 truncate text-[11.5px] text-ink-400 dark:text-ink-500">Collected minus expenses</p>
        </div>
      </div>
      )}

      {/* Charts Row: Billed vs Collected + Occupancy Donut */}
      {dataLoading && !data ? (
        <ChartPanelSkeleton />
      ) : (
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
              {data?.monthlyTrend.length === 0 ? (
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
                    {data?.monthlyTrend.map((m) => {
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
            <a href="/occupancy" className="btn-link">Explore</a>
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
                    strokeDasharray={`${(2 * Math.PI * 40 * occupancyRate) / 100} ${2 * Math.PI * 40}`}
                    className="stroke-brand-600 transition-all duration-500 dark:stroke-brand-500"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[20px] font-semibold tabular-nums leading-6 text-ink-900 dark:text-white">
                    {occupancyRate.toFixed(0)}%
                  </span>
                  <span className="text-[10px] uppercase tracking-wider text-ink-400">occupied</span>
                </div>
              </div>
              <div className="min-w-0 flex-1 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] text-ink-500 dark:text-ink-400">Occupied</span>
                  <span className="text-[12.5px] font-medium tabular-nums text-ink-900 dark:text-white">{kpis?.occupiedUnits ?? 0}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] text-ink-500 dark:text-ink-400">Vacant</span>
                  <span className="text-[12.5px] font-medium tabular-nums text-ink-900 dark:text-white">{kpis?.vacantUnits ?? 0}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] text-ink-500 dark:text-ink-400">Maintenance</span>
                  <span className="text-[12.5px] font-medium tabular-nums text-ink-900 dark:text-white">{kpis?.maintenanceUnits ?? 0}</span>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-ink-100 pt-2.5 dark:border-ink-800">
                  <span className="text-[12.5px] text-ink-500 dark:text-ink-400">Total units</span>
                  <span className="text-[12.5px] font-medium tabular-nums text-ink-900 dark:text-white">{kpis?.totalUnits ?? 0}</span>
                </div>
              </div>
            </div>

            <div className="mt-5 space-y-3.5">
              {data?.propertyBreakdown.slice(0, 4).map((prop) => {
                const total = prop.total_units;
                const occupied = prop.occupied_units;
                const pct = total > 0 ? Math.round((occupied / total) * 100) : 0;
                return (
                  <div key={prop.id}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-2">
                      <span className="truncate text-[12.5px] font-medium text-ink-800 dark:text-ink-200">{prop.name}</span>
                      <span className="flex-shrink-0 text-[11px] tabular-nums text-ink-400">
                        {occupied}/{total} · {pct}%
                      </span>
                    </div>
                    <div className="progress">
                      <div className="progress-bar" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
              {data?.propertyBreakdown.length === 0 && (
                <p className="py-4 text-center text-[12.5px] text-ink-500 dark:text-ink-400">No properties added yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Property/Building Selector Toolbar */}
      <div className="toolbar">
        <div className="min-w-0 flex-1">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="form-group mb-0">
              <label htmlFor="dashProperty" className="label">Property</label>
              <select
                id="dashProperty"
                className="input"
                value={filters.propertyId}
                onChange={(e: Event) => handleFilterChange('propertyId', (e.currentTarget as HTMLSelectElement).value)}
              >
                <option value="">All properties</option>
                {data?.filters.properties.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div className="form-group mb-0">
              <label htmlFor="dashBuilding" className="label">Building</label>
              <select
                id="dashBuilding"
                className="input"
                value={filters.buildingId}
                onChange={(e: Event) => handleFilterChange('buildingId', (e.currentTarget as HTMLSelectElement).value)}
                disabled={visibleBuildings.length === 0}
              >
                <option value="">All buildings</option>
                {visibleBuildings.map(b => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div className="form-group mb-0">
              <label htmlFor="dashFloor" className="label">Floor</label>
              <select
                id="dashFloor"
                className="input"
                value={filters.floorId}
                onChange={(e: Event) => handleFilterChange('floorId', (e.currentTarget as HTMLSelectElement).value)}
                disabled={visibleFloors.length === 0}
              >
                <option value="">All floors</option>
                {visibleFloors.map(f => (
                  <option key={f.id} value={f.id}>{f.building_name} - {f.name}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
        <div className="flex flex-shrink-0 items-center justify-end gap-2 whitespace-nowrap pb-1.5 pl-1 text-[12px] text-ink-500 dark:text-ink-400">
          {dataLoading && <InlineRefreshing />}
          {data?.units.length ?? 0} unit{data?.units.length === 1 ? '' : 's'}
        </div>
      </div>

      {/* Floor-wise Unit Grid */}
      {dataLoading && !data ? (
        <div className="card" aria-busy="true">
          <div className="p-4">
            <DataSectionLoading variant="cards" rows={8} />
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="card-header flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <h2 className="card-title">Units <span className="ml-1 text-ink-400">({data?.units.length ?? 0})</span></h2>
            <div className="flex items-center gap-3 text-[11.5px] text-ink-500 dark:text-ink-400 flex-wrap">
              <LegendItem color="bg-emerald-500" label="Available" />
              <LegendItem color="bg-brand-600" label="Occupied" />
              <LegendItem color="bg-amber-500" label="Maintenance" />
              <LegendItem color="bg-red-500" label="Overdue" />
            </div>
          </div>
          {data?.units.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-[13px] font-medium text-ink-700 dark:text-ink-200">No units found</p>
              <p className="mt-1 text-[12px] text-ink-500 dark:text-ink-400">
                {hasActiveFilters ? 'Try adjusting your filters to see more units.' : 'No rental units have been added yet.'}
              </p>
            </div>
          ) : (
            <div className="p-4">
              <div className="space-y-5">
              {Array.from(unitsByFloor.entries()).map(([floorKey, floorUnits]) => {
                const [, floorLabel, buildingName] = floorKey.split('|');
                const occupiedCount = floorUnits.filter(u => u.occupancy_status === 'occupied').length;
                const vacantCount = floorUnits.filter(u => u.occupancy_status === 'vacant').length;
                const maintenanceCount = floorUnits.filter(u => u.occupancy_status === 'maintenance').length;
                const overdueCount = floorUnits.filter(u => u.has_overdue).length;

                return (
                  <div key={floorKey} className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-400 dark:text-ink-500">
                          {buildingName} · {floorLabel}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> {vacantCount}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-brand-500" /> {occupiedCount}
                          </span>
                          {maintenanceCount > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> {maintenanceCount}
                            </span>
                          )}
                          {overdueCount > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300">
                              <span className="h-1.5 w-1.5 rounded-full bg-red-500" /> {overdueCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                      {floorUnits.map(unit => (
                        <UnitCard key={unit.id} unit={unit} onClick={() => openUnitDrawer(unit)} />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
      )}

      {/* Occupancy by Property Table + Alerts */}
      {dataLoading && !data ? (
        <DataSectionLoading variant="table" columns={7} rows={6} />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="card lg:col-span-2">
            <div className="card-header">
              <div>
                <h2 className="card-title">Occupancy by property</h2>
                <p className="card-subtitle">Unit counts and active rent per property</p>
              </div>
              <a href="/reports" className="btn-link">Full report</a>
            </div>
            <div className="card-body p-0">
              <div className="table-container">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Property</th>
                      <th className="text-right">Total</th>
                      <th className="text-right">Occupied</th>
                      <th className="text-right">Vacant</th>
                      <th className="text-right">Maintenance</th>
                      <th className="text-right">Occupancy</th>
                      <th className="text-right">Active rent/mo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data?.propertyBreakdown.map(prop => {
                    const total = prop.total_units;
                    const occupied = prop.occupied_units;
                    const vacant = prop.vacant_units;
                    const maintenance = prop.maintenance_units;
                    const pct = total > 0 ? Math.round((occupied / total) * 100) : 0;
                    return (
                      <tr key={prop.id}>
                        <td className="cell-primary">{prop.name}</td>
                        <td className="money text-right">{total}</td>
                        <td className="money text-right text-emerald-700 dark:text-emerald-400">{occupied}</td>
                        <td className="money text-right text-amber-700 dark:text-amber-400">{vacant}</td>
                        <td className="money text-right text-orange-700 dark:text-orange-400">{maintenance}</td>
                        <td className="money text-right">
                          <div className="flex items-center justify-end gap-2 w-[100px]">
                            <div className="progress flex-1">
                              <div className="progress-bar" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="text-[11px] tabular-nums text-ink-500 dark:text-ink-400">{pct}%</span>
                          </div>
                        </td>
                        <td className="money text-right">{formatCurrency(prop.active_monthly_rent_paisa)}</td>
                      </tr>
                    );
                  })}
                  {data?.propertyBreakdown.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-[13px] text-ink-500 dark:text-ink-400">No properties found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Actionable Alerts Panel */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Needs attention</h2>
          </div>
          <div className="card-body p-0 space-y-4">
            {/* Overdue Rent */}
            <div>
              <h3 className="px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-400 dark:text-ink-500 border-b border-ink-100 dark:border-ink-800">
                Overdue rent ({data?.alerts.overdueInvoices.length ?? 0})
              </h3>
              <div className="divide-y divide-ink-100 dark:divide-ink-800 max-h-[240px] overflow-y-auto">
                {data?.alerts.overdueInvoices.slice(0, 5).map(inv => {
                  const days = daysFromToday(inv.due_date);
                  return (
                    <div key={inv.id} className="flex items-center gap-3 px-5 py-3">
                      <span className="avatar h-8 w-8 flex-shrink-0">{initials(inv.tenant_name)}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-ink-900 dark:text-white">{inv.tenant_name}</p>
                        <p className="truncate text-[11.5px] text-ink-500 dark:text-ink-400">
                          {inv.property_name} · {inv.unit_number}
                          <span className="mx-1.5 text-ink-300 dark:text-ink-600">·</span>
                          {Math.abs(days)}d overdue
                        </p>
                      </div>
                      <div className="flex flex-shrink-0 flex-col items-end gap-1">
                        <span className="text-[13px] font-semibold tabular-nums text-red-600 dark:text-red-400">
                          {formatCurrency(inv.outstanding_paisa)}
                        </span>
                        <span className="badge badge-danger capitalize">{inv.status}</span>
                      </div>
                    </div>
                  );
                })}
                {(data?.alerts.overdueInvoices.length ?? 0) === 0 && (
                  <div className="px-5 py-8 text-center">
                    <p className="text-[13px] font-medium text-ink-700 dark:text-ink-200">No overdue rent</p>
                    <p className="mt-1 text-[12px] text-ink-500 dark:text-ink-400">All invoices are current.</p>
                  </div>
                )}
              </div>
            </div>

            {/* Expiring Agreements */}
            <div>
              <h3 className="px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-400 dark:text-ink-500 border-b border-ink-100 dark:border-ink-800">
                Expiring agreements ({data?.alerts.expiringAgreements.length ?? 0})
              </h3>
              <div className="divide-y divide-ink-100 dark:divide-ink-800">
                {data?.alerts.expiringAgreements.slice(0, 5).map(ag => {
                  const days = daysFromToday(ag.end_date);
                  return (
                    <div key={ag.id} className="flex items-center gap-3 px-5 py-3">
                      <span className="avatar h-8 w-8 flex-shrink-0 bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
                        <CalendarIcon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-ink-900 dark:text-white">{ag.tenant_name}</p>
                        <p className="truncate text-[11.5px] text-ink-500 dark:text-ink-400">
                          {ag.property_name} · {ag.unit_number}
                          <span className="mx-1.5 text-ink-300 dark:text-ink-600">·</span>
                          {days > 0 ? `Expires in ${days}d` : `Expired ${Math.abs(days)}d ago`}
                        </p>
                      </div>
                      <span className="text-[12px] font-medium tabular-nums text-amber-700 dark:text-amber-400">
                        {formatCurrency(ag.monthly_rent_paisa)}/mo
                      </span>
                    </div>
                  );
                })}
                {(data?.alerts.expiringAgreements.length ?? 0) === 0 && (
                  <div className="px-5 py-8 text-center">
                    <p className="text-[13px] font-medium text-ink-700 dark:text-ink-200">No expiring agreements</p>
                    <p className="mt-1 text-[12px] text-ink-500 dark:text-ink-400">All active agreements are current.</p>
                  </div>
                )}
              </div>
            </div>

            {/* Vacant Units */}
            <div>
              <h3 className="px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-400 dark:text-ink-500 border-b border-ink-100 dark:border-ink-800">
                Vacant units ({data?.alerts.vacantUnits ?? 0})
              </h3>
              <div className="px-5 py-4">
                {(data?.alerts.vacantUnits ?? 0) > 0 ? (
                  <div className="flex items-center justify-between">
                    <p className="text-[13px] text-ink-700 dark:text-ink-200">
                      {data?.alerts.vacantUnits} unit{data?.alerts.vacantUnits === 1 ? '' : 's'} available for rent
                    </p>
                    <a href="/units" className="btn-secondary btn-sm">View all</a>
                  </div>
                ) : (
                  <p className="text-center text-[13px] text-ink-500 dark:text-ink-400">No vacant units.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Quick Actions */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <QuickActionLink href="/properties" icon={BuildingIcon} label="Properties & owners" description="Portfolio and buildings" />
        <QuickActionLink href="/units" icon={DoorIcon} label="Units & floors" description="Configure rentable units" />
        <QuickActionLink href="/tenants" icon={UsersIcon} label="Tenants" description="Register and manage tenants" />
        <QuickActionLink href="/invoices" icon={InvoiceIcon} label="Rent & reminders" description="Generate rent, send WhatsApp" />
      </div>

      {/* Unit Detail Drawer */}
      <UnitDrawer
        isOpen={showUnitDrawer}
        onClose={() => setShowUnitDrawer(false)}
        unit={selectedUnit}
        onOnboardTenant={openOnboardingWizard}
        onRecordPayment={(unit) => setPaymentUnit(unit)}
      />

      {/* Record Payment Modal (sibling of the drawer so it stacks above it) */}
      <RecordPaymentModal
        key={paymentUnit?.id ?? 'closed'}
        unit={paymentUnit}
        onClose={() => setPaymentUnit(null)}
        onRecorded={() => { loadData(); }}
      />

      {/* Tenant Onboarding Wizard */}
      <TenantOnboardingWizard
        isOpen={showOnboardingWizard}
        onClose={() => { setShowOnboardingWizard(false); setOnboardingUnitId(null); }}
        onSuccess={handleOnboardingSuccess}
        prefillUnitId={onboardingUnitId || undefined}
      />
    </div>
  );
}

// ========== COMPONENTS ==========

function StatCard({
  label,
  value,
  icon: Icon,
  color,
  trend,
}: {
  label: string;
  value: number | string;
  icon: (props: { className?: string }) => preact.JSX.Element;
  color: string;
  trend?: string;
}) {
  return (
    <div className="stat-card">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="stat-label">{label}</p>
          <p className="stat-value">{value}</p>
          {trend && <p className="stat-hint mt-3">{trend}</p>}
        </div>
        <span className={`stat-icon ${color} text-white ring-0`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
    </div>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-2 w-2 rounded-full ${color}`} />
      <span>{label}</span>
    </span>
  );
}

function UnitCard({ unit, onClick }: { unit: Unit; onClick: () => void }) {
  const isOverdue = unit.has_overdue && unit.occupancy_status === 'occupied';

  const statusConfig = {
    vacant: { bg: 'bg-emerald-500', badge: 'badge-success', text: 'Available', dot: 'bg-emerald-500' },
    occupied: { bg: isOverdue ? 'bg-red-500' : 'bg-brand-600', badge: isOverdue ? 'badge-danger' : 'badge-info', text: isOverdue ? 'Overdue' : 'Occupied', dot: isOverdue ? 'bg-red-500' : 'bg-brand-500' },
    maintenance: { bg: 'bg-amber-500', badge: 'badge-warning', text: 'Maintenance', dot: 'bg-amber-500' },
  };

  const status = statusConfig[unit.occupancy_status];

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative cursor-pointer rounded-xl border border-ink-200/90 bg-white p-4 text-left shadow-card transition-all hover:border-ink-300 hover:shadow-md dark:border-ink-800 dark:bg-ink-900 dark:hover:border-ink-700"
      aria-label={`View unit ${unit.unit_number} details`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[15px] font-semibold text-ink-900 dark:text-white">{unit.unit_number}</span>
            <span className={`badge ${status.badge}`}>
              <span className={`dot ${status.dot}`} />
              {status.text}
            </span>
          </div>
          <p className="mt-1 truncate text-[12px] text-ink-500 dark:text-ink-400" title={`${unit.property_name} · ${unit.building_name} · ${unit.floor_label}`}>
            {unit.property_name} · {unit.building_name} · {unit.floor_label}
          </p>
          {unit.occupancy_status === 'occupied' && unit.tenant_name && (
            <p className="mt-2 flex items-center gap-1.5 text-[12.5px] text-ink-600 dark:text-ink-300">
              <UserIcon className="h-3.5 w-3.5 text-ink-400" />
              <span className="truncate font-medium">{unit.tenant_name}</span>
            </p>
          )}
          {unit.occupancy_status === 'maintenance' && (
            <p className="mt-2 flex items-center gap-1.5 text-[12.5px] text-amber-700 dark:text-amber-300">
              <ToolIcon className="h-3.5 w-3.5" />
              <span>Under maintenance</span>
            </p>
          )}
          <p className="money mt-3 text-[13px] text-ink-900 dark:text-white">
            {formatCurrency(unit.monthly_rent_paisa)}<span className="font-normal text-ink-400 dark:text-ink-500">/mo</span>
          </p>
        </div>
      </div>
      <ChevronRightIcon className="absolute right-3 top-4 h-4 w-4 text-ink-300 opacity-0 transition-opacity group-hover:opacity-100 dark:text-ink-600" />
    </button>
  );
}

function UnitDrawer({
  isOpen,
  onClose,
  unit,
  onOnboardTenant,
  onRecordPayment,
}: {
  isOpen: boolean;
  onClose: () => void;
  unit: Unit | null;
  onOnboardTenant?: (unitId: string) => void;
  onRecordPayment?: (unit: Unit) => void;
}) {
  if (!unit) return null;

  const statusLabels: Record<string, { label: string; badge: string; color: string }> = {
    vacant: { label: 'Available', badge: 'badge-success', color: 'bg-emerald-500' },
    occupied: { label: 'Occupied', badge: 'badge-info', color: 'bg-brand-600' },
    maintenance: { label: 'Maintenance', badge: 'badge-warning', color: 'bg-amber-500' },
  };

  const status = statusLabels[unit.occupancy_status];
  const isOverdue = unit.has_overdue && unit.occupancy_status === 'occupied';

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-end bg-ink-950/50 p-0 backdrop-blur-[2px] transition-opacity ${
        isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-title"
    >
      <div
        className={`w-full max-w-md sm:max-w-lg lg:max-w-xl h-full bg-white shadow-pop animate-slide-in dark:bg-ink-900 flex flex-col ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-ink-200/80 px-5 py-4 dark:border-ink-800">
          <div>
            <h3 id="drawer-title" className="text-xl font-bold text-gray-900 dark:text-white">Unit {unit.unit_number}</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              {unit.property_name} · {unit.building_name} · {unit.floor_label}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className={`badge ${status.badge} text-sm py-1.5 px-3`}>
              <span className={`dot ${status.color} mr-1.5`} />
              {status.label}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="btn-icon h-8 w-8"
              aria-label="Close drawer"
            >
              <XIcon className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-6">
          {/* Unit Info */}
          <div className="space-y-4">
            <h4 className="font-medium text-ink-900 dark:text-white border-b border-ink-200 dark:border-ink-700 pb-2">
              Unit Information
            </h4>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div className="min-w-0">
                <dt className="text-ink-500 dark:text-ink-400">Unit Type</dt>
                <dd className="font-medium text-ink-900 dark:text-white capitalize">{unit.unit_type}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-ink-500 dark:text-ink-400">Monthly Rent</dt>
                <dd className="money font-medium text-ink-900 dark:text-white">{formatCurrency(unit.monthly_rent_paisa)}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-ink-500 dark:text-ink-400">Security Deposit</dt>
                <dd className="money font-medium text-ink-900 dark:text-white">{formatCurrency(unit.security_deposit_paisa)}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-ink-500 dark:text-ink-400">Current Status</dt>
                <dd className="mt-0.5 font-medium">
                  <span className={`badge ${status.badge}`}>{status.label}</span>
                </dd>
              </div>
              {unit.rent_due_day && (
                <div className="min-w-0">
                  <dt className="text-ink-500 dark:text-ink-400">Rent Due Day</dt>
                  <dd className="font-medium text-ink-900 dark:text-white">{unit.rent_due_day}</dd>
                </div>
              )}
              {unit.occupancy_status === 'occupied' && isOverdue && (
                <div className="col-span-2 p-3 bg-red-50 dark:bg-red-500/10 rounded-lg border border-red-200 dark:border-red-500/20">
                  <dt className="text-red-700 dark:text-red-400 flex items-center gap-1.5">
                    <AlertCircleIcon className="h-4 w-4" />
                    Overdue Payment
                  </dt>
                  <dd className="font-medium text-red-700 dark:text-red-400 mt-1">This unit has overdue rent invoices</dd>
                </div>
              )}
            </dl>
          </div>

          {/* Location Hierarchy */}
          <div className="space-y-4">
            <h4 className="font-medium text-ink-900 dark:text-white border-b border-ink-200 dark:border-ink-700 pb-2">
              Location
            </h4>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div className="min-w-0">
                <dt className="text-ink-500 dark:text-ink-400">Property</dt>
                <dd className="font-medium text-ink-900 dark:text-white break-words">{unit.property_name}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-ink-500 dark:text-ink-400">Building</dt>
                <dd className="font-medium text-ink-900 dark:text-white break-words">{unit.building_name}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-ink-500 dark:text-ink-400">Floor</dt>
                <dd className="font-medium text-ink-900 dark:text-white">{unit.floor_label}</dd>
              </div>
            </dl>
          </div>

          {/* Tenant Info (if occupied) */}
          {unit.occupancy_status === 'occupied' && unit.tenant_name && (
            <div className="space-y-4 p-4 bg-emerald-50 dark:bg-emerald-500/10 rounded-lg border border-emerald-200 dark:border-emerald-500/20">
              <h4 className="font-medium text-ink-900 dark:text-white flex items-center gap-2">
                <UserIcon className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                Current Tenant
              </h4>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
                <div className="min-w-0">
                  <dt className="text-ink-500 dark:text-ink-400">Name</dt>
                  <dd className="font-medium text-ink-900 dark:text-white break-words">{unit.tenant_name}</dd>
                </div>
                {unit.tenant_phone && (
                  <div className="min-w-0">
                    <dt className="text-ink-500 dark:text-ink-400">Phone</dt>
                    <dd className="font-medium text-ink-900 dark:text-white break-words">{unit.tenant_phone}</dd>
                  </div>
                )}
                {unit.agreement_id && unit.start_date && (
                  <div className="min-w-0">
                    <dt className="text-ink-500 dark:text-ink-400">Agreement Start</dt>
                    <dd className="font-medium text-ink-900 dark:text-white">{formatDate(unit.start_date)}</dd>
                  </div>
                )}
                {unit.agreement_id && unit.end_date && (
                  <div className="min-w-0">
                    <dt className="text-ink-500 dark:text-ink-400">Agreement End</dt>
                    <dd className="font-medium text-ink-900 dark:text-white">{formatDate(unit.end_date)}</dd>
                  </div>
                )}
                {unit.rent_due_day && (
                  <div className="min-w-0">
                    <dt className="text-ink-500 dark:text-ink-400">Rent Due Day</dt>
                    <dd className="font-medium text-ink-900 dark:text-white">{unit.rent_due_day}</dd>
                  </div>
                )}
              </dl>
              <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 pt-3 border-t border-emerald-200 dark:border-emerald-500/20">
                <button
                  type="button"
                  className="btn-secondary text-sm"
                  onClick={() => { window.location.href = `/agreements?unit=${unit.id}`; onClose(); }}
                >
                  <DocumentIcon /> View Agreement
                </button>
                <button
                  type="button"
                  className="btn-secondary text-sm"
                  onClick={() => { window.location.href = `/invoices?unit=${unit.id}`; onClose(); }}
                >
                  <DocumentCurrencyIcon /> View Invoices
                </button>
                <button
                  type="button"
                  className="btn-primary text-sm"
                  onClick={() => onRecordPayment?.(unit)}
                >
                  <WalletIcon /> Record Payment
                </button>
              </div>
            </div>
          )}

          {/* Maintenance Info (if maintenance) */}
          {unit.occupancy_status === 'maintenance' && (
            <div className="space-y-4 p-4 bg-amber-50 dark:bg-amber-500/10 rounded-lg border border-amber-200 dark:border-amber-500/20">
              <h4 className="font-medium text-gray-900 dark:text-white flex items-center gap-2">
                <ToolIcon className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                Maintenance Status
              </h4>
              <p className="text-sm text-gray-700 dark:text-gray-300">
                This unit is currently under maintenance and not available for rent.
              </p>
              <button
                type="button"
                className="btn-secondary text-sm"
                onClick={() => { window.location.href = `/units`; onClose(); }}
              >
                <EditIcon /> Edit Unit Status
              </button>
            </div>
          )}

          {/* Vacant Info (if vacant) */}
          {unit.occupancy_status === 'vacant' && (
            <div className="space-y-4 p-4 bg-blue-50 dark:bg-blue-500/10 rounded-lg border border-blue-200 dark:border-blue-500/20">
              <h4 className="font-medium text-gray-900 dark:text-white flex items-center gap-2">
                <CheckCircleIcon className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                Available for Rent
              </h4>
              <p className="text-sm text-gray-700 dark:text-gray-300">
                This unit is currently vacant and ready for a new tenant.
              </p>
              <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 pt-3 border-t border-blue-200 dark:border-blue-500/20">
                <button
                  type="button"
                  className="btn-primary text-sm"
                  onClick={() => { onOnboardTenant?.(unit.id); onClose(); }}
                >
                  <UserPlusIcon /> Onboard Tenant
                </button>
                <button
                  type="button"
                  className="btn-secondary text-sm"
                  onClick={() => { window.location.href = `/agreements?unit=${unit.id}`; onClose(); }}
                >
                  <PlusIcon /> Create Agreement
                </button>
                <button
                  type="button"
                  className="btn-secondary text-sm"
                  onClick={() => { window.location.href = `/units`; onClose(); }}
                >
                  <EditIcon /> Edit Unit
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function RecordPaymentModal({
  unit,
  onClose,
  onRecorded,
}: {
  unit: Unit | null;
  onClose: () => void;
  onRecorded?: () => void;
}) {
  const [invoices, setInvoices] = useState<PaymentInvoice[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [form, setForm] = useState({
    invoiceId: '',
    amountTaka: '',
    paymentMethod: 'cash',
    transactionReference: '',
    paidAt: getCurrentDateInDhaka(),
  });

  useEffect(() => {
    const tenantId = unit?.tenant_id;
    if (!unit || !tenantId) {
      setInvoices([]);
      setLoading(false);
      setLoadError(null);
      return;
    }

    let cancelled = false;
    setIdempotencyKey(generateId());
    setInvoices([]);
    setLoading(true);
    setLoadError(null);
    setFormError(null);
    setForm({
      invoiceId: '',
      amountTaka: '',
      paymentMethod: 'cash',
      transactionReference: '',
      paidAt: getCurrentDateInDhaka(),
    });

    (async () => {
      try {
        const res = await invoiceApi.list({
          tenantId,
          status: 'issued,partial,overdue',
          pageSize: 100,
        });
        if (cancelled) return;

        const unpaid = ((res.data?.invoices ?? []) as PaymentInvoice[])
          .filter((invoice) => invoice.outstanding_paisa > 0);
        setInvoices(unpaid);

        const first = unpaid[0];
        if (first) {
          setForm((prev) => ({
            ...prev,
            invoiceId: first.id,
            amountTaka: String(first.outstanding_paisa / 100),
          }));
        }
      } catch (error: any) {
        if (!cancelled) {
          setLoadError(error?.message || 'Failed to load unpaid invoices.');
          showToast({ type: 'error', title: 'Failed to load invoices', message: error?.message });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [unit?.id]);

  useEffect(() => {
    if (!unit) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [unit, onClose]);

  if (!unit) return null;

  const selectedInvoice = invoices.find((invoice) => invoice.id === form.invoiceId) ?? null;
  const tenantLabel = `${unit.tenant_name ?? ''}${unit.tenant_phone ? ` · ${unit.tenant_phone}` : ''}`;

  const handleInvoiceChange = (invoiceId: string) => {
    const selected = invoices.find((invoice) => invoice.id === invoiceId);
    setForm((prev) => ({
      ...prev,
      invoiceId,
      amountTaka: selected ? String(selected.outstanding_paisa / 100) : '',
    }));
    setFormError(null);
  };

  const handleSubmit = async (event: Event) => {
    event.preventDefault();
    if (!unit.tenant_id) {
      setFormError('This unit has no active tenant.');
      return;
    }
    if (!selectedInvoice) {
      setFormError('Select an unpaid invoice.');
      return;
    }

    const amountPaisa = Math.round((Number.parseFloat(form.amountTaka) || 0) * 100);
    if (!Number.isFinite(amountPaisa) || amountPaisa <= 0) {
      setFormError('Enter an amount greater than zero.');
      return;
    }
    if (amountPaisa > selectedInvoice.outstanding_paisa) {
      setFormError(`Amount cannot exceed the outstanding balance of ${formatCurrency(selectedInvoice.outstanding_paisa)}.`);
      return;
    }
    if (!form.paidAt) {
      setFormError('Select a payment date.');
      return;
    }
    if (!idempotencyKey) {
      setFormError('Payment form is not ready yet. Please try again.');
      return;
    }

    setFormError(null);
    try {
      setSubmitting(true);
      const res = await paymentApi.create({
        tenantId: unit.tenant_id,
        invoiceId: selectedInvoice.id,
        amountPaisa,
        paymentMethod: form.paymentMethod,
        transactionReference: form.transactionReference.trim() || undefined,
        paidAt: form.paidAt,
        idempotencyKey,
      });
      if (res.success) {
        showToast({
          type: 'success',
          title: res.data?.deduplicated ? 'Payment already recorded' : 'Payment recorded',
          message: res.data?.invoiceStatus ? `Invoice is now ${res.data.invoiceStatus}` : undefined,
        });
        onClose();
        onRecorded?.();
      } else {
        setFormError('Payment could not be recorded. Please try again.');
        showToast({ type: 'error', title: 'Failed to record payment' });
      }
    } catch (error: any) {
      setFormError(error?.message || 'Failed to record payment.');
      showToast({ type: 'error', title: 'Failed to record payment', message: error?.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <Modal isOpen onClose={onClose} title="Record Payment" size="lg">
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <FormSection title="Payment Details">
          <FormGrid columns={2}>
            <FormField label="Tenant">
              <Input
                id="recordPaymentTenant"
                type="text"
                value={tenantLabel}
                readOnly
                tabIndex={-1}
              />
            </FormField>
            <FormField label="Unpaid Invoice" required>
              {loading ? (
                <p className="form-hint" role="status">Loading unpaid invoices…</p>
              ) : loadError ? (
                <p className="form-error" role="alert">{loadError}</p>
              ) : invoices.length === 0 ? (
                <p className="form-hint">No outstanding invoices for this tenant/unit.</p>
              ) : (
                <Select
                  id="recordPaymentInvoice"
                  value={form.invoiceId}
                  onChange={(e: Event) => handleInvoiceChange((e.currentTarget as HTMLSelectElement).value)}
                  required
                >
                  {invoices.map((invoice) => (
                    <option key={invoice.id} value={invoice.id}>
                      Unit {invoice.unit_number} · {formatDate(invoice.billing_period_start)} → {formatDate(invoice.billing_period_end)} · Outstanding {formatCurrency(invoice.outstanding_paisa)}
                    </option>
                  ))}
                </Select>
              )}
            </FormField>
          </FormGrid>

          {!loading && !loadError && invoices.length > 0 && (
            <>
              <FormGrid columns={2}>
                <FormField label="Amount (৳)" required hint="Enter amount in Taka">
                  <Input
                    id="recordPaymentAmount"
                    type="number"
                    value={form.amountTaka}
                    onChange={(e: Event) => {
                      setForm((prev) => ({ ...prev, amountTaka: (e.currentTarget as HTMLInputElement).value }));
                      setFormError(null);
                    }}
                    placeholder="10000"
                    required
                    min="1"
                    step="1"
                  />
                </FormField>
                <FormField label="Payment Method" required>
                  <Select
                    id="recordPaymentMethod"
                    value={form.paymentMethod}
                    onChange={(e: Event) => setForm((prev) => ({ ...prev, paymentMethod: (e.currentTarget as HTMLSelectElement).value }))}
                    required
                  >
                    <option value="cash">Cash</option>
                    <option value="bank">Bank Transfer</option>
                    <option value="bkash">bKash</option>
                    <option value="nagad">Nagad</option>
                    <option value="other">Other</option>
                  </Select>
                </FormField>
              </FormGrid>
              <FormGrid columns={2}>
                <FormField label="Transaction Reference" hint="Optional reference number">
                  <Input
                    id="recordPaymentReference"
                    type="text"
                    value={form.transactionReference}
                    onChange={(e: Event) => setForm((prev) => ({ ...prev, transactionReference: (e.currentTarget as HTMLInputElement).value }))}
                    placeholder="TXN123456"
                  />
                </FormField>
                <FormField label="Payment Date" required>
                  <Input
                    id="recordPaymentDate"
                    type="date"
                    value={form.paidAt}
                    onChange={(e: Event) => {
                      setForm((prev) => ({ ...prev, paidAt: (e.currentTarget as HTMLInputElement).value }));
                      setFormError(null);
                    }}
                    required
                  />
                </FormField>
              </FormGrid>
            </>
          )}
        </FormSection>

        {formError && <p className="form-error" role="alert">{formError}</p>}

        <FormActions>
          <button type="button" onClick={onClose} className="btn-secondary" disabled={submitting}>Cancel</button>
          <button
            type="submit"
            className="btn-primary"
            disabled={submitting || loading || !!loadError || !selectedInvoice}
          >
            {submitting ? 'Recording...' : 'Record Payment'}
          </button>
        </FormActions>
      </form>
      </Modal>
    </div>
  );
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

function OccupiedIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
    </IconBase>
  );
}

function VacantIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </IconBase>
  );
}

function ResetIcon({ className }: { className?: string }) {
  return <IconBase className={className}><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></IconBase>;
}

function ChevronRightIcon({ className }: { className?: string }) {
  return <IconBase className={className}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></IconBase>;
}

function UserIcon({ className }: { className?: string }) {
  return <IconBase className={className}><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></IconBase>;
}

function ToolIcon({ className }: { className?: string }) {
  return <IconBase className={className}><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></IconBase>;
}

function CheckCircleIcon({ className }: { className?: string }) {
  return <IconBase className={className}><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></IconBase>;
}

function DocumentIcon({ className }: { className?: string }) {
  return <IconBase className={className}><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></IconBase>;
}

function DocumentCurrencyIcon({ className }: { className?: string }) {
  return <IconBase className={className}><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></IconBase>;
}

function PlusIcon({ className }: { className?: string }) {
  return <IconBase className={className}><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></IconBase>;
}

function EditIcon({ className }: { className?: string }) {
  return <IconBase className={className}><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></IconBase>;
}

function XIcon({ className }: { className?: string }) {
  return <IconBase className={className}><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></IconBase>;
}

function UserPlusIcon({ className }: { className?: string }) {
  return <IconBase className={className}><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></IconBase>;
}

function CalendarIcon({ className }: { className?: string }) {
  return <IconBase className={className}><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></IconBase>;
}

function AlertCircleIcon({ className }: { className?: string }) {
  return <IconBase className={className}><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v3.75m0 3.75h.008v.008H12v-.008zM10.34 3.94l-7.1 12.3A1.75 1.75 0 004.76 19h14.48a1.75 1.75 0 001.52-2.76l-7.1-12.3a1.75 1.75 0 00-3.32 0z" /></IconBase>;
}