import { useState, useEffect, useRef } from 'preact/hooks';
import { reportApi } from '../utils/api';
import { formatCurrency } from '../../shared/utils';
import { showToast } from '../components/Toaster';
import { Modal } from '../components/Modal';
import { EmptyState, EmptyIllustrations } from '../components/EmptyState';
import { TenantOnboardingWizard } from '../components/TenantOnboardingWizard';
import { DataSectionLoading, InlineRefreshing } from '../components/InlineLoading';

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
}

interface Summary {
  totalUnits: number;
  occupiedUnits: number;
  vacantUnits: number;
  maintenanceUnits: number;
  occupancyRate: number;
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
  status: string;
}

export function OccupancyDashboardPage() {
  const [units, setUnits] = useState<Unit[]>([]);
  const [summary, setSummary] = useState<Summary>({
    totalUnits: 0,
    occupiedUnits: 0,
    vacantUnits: 0,
    maintenanceUnits: 0,
    occupancyRate: 0,
  });
  const [properties, setProperties] = useState<FilterOption[]>([]);
  const [buildings, setBuildings] = useState<FilterOption[]>([]);
  const [floors, setFloors] = useState<FilterOption[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const occupancyRequestId = useRef(0);
  const [filters, setFilters] = useState<Filters>({
    propertyId: '',
    buildingId: '',
    floorId: '',
    status: '',
  });
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedUnit, setSelectedUnit] = useState<Unit | null>(null);
  const [showOnboardingWizard, setShowOnboardingWizard] = useState(false);
  const [onboardingUnitId, setOnboardingUnitId] = useState<string | null>(null);

  const handleOnboardingSuccess = (result: { tenantId: string; agreementId: string; unitId: string }) => {
    showToast({ type: 'success', title: 'Tenant onboarded successfully' });
    loadData();
  };

  const openOnboardingWizard = (unitId: string) => {
    setOnboardingUnitId(unitId);
    setShowOnboardingWizard(true);
  };

  const loadData = async () => {
    const requestId = ++occupancyRequestId.current;
    try {
      setDataLoading(true);
      const response = await reportApi.getOccupancyDashboard(filters);
      if (requestId !== occupancyRequestId.current) return;
      if (response.success && response.data) {
        setUnits(response.data.units);
        setSummary(response.data.summary);
        setProperties(response.data.filters.properties);
        setBuildings(response.data.filters.buildings);
        setFloors(response.data.filters.floors);
        // Sync applied filters to handle cascading resets
        setFilters(prev => ({
          ...prev,
          propertyId: response.data.filters.applied.propertyId || '',
          buildingId: response.data.filters.applied.buildingId || '',
          floorId: response.data.filters.applied.floorId || '',
          status: response.data.filters.applied.status || '',
        }));
      }
    } catch (error: any) {
      if (requestId === occupancyRequestId.current) {
        showToast({ type: 'error', title: 'Failed to load occupancy data', message: error.message });
      }
    } finally {
      if (requestId === occupancyRequestId.current) {
        setDataLoading(false);
        setHasLoaded(true);
      }
    }
  };

  useEffect(() => {
    loadData();
  }, [filters.propertyId, filters.buildingId, filters.floorId, filters.status]);

  const handleFilterChange = (key: keyof Filters, value: string) => {
    setFilters(prev => {
      const next = { ...prev, [key]: value };
      // Cascade reset: property change resets building/floor, building change resets floor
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
    setFilters({ propertyId: '', buildingId: '', floorId: '', status: '' });
  };

  const openUnitDetail = (unit: Unit) => {
    setSelectedUnit(unit);
    setShowDetailModal(true);
  };

  const visibleBuildings = filters.propertyId
    ? buildings.filter(b => b.property_id === filters.propertyId)
    : buildings;

  const visibleFloors = filters.buildingId
    ? floors.filter(f => f.building_id === filters.buildingId)
    : filters.propertyId
      ? floors.filter(f => f.property_id === filters.propertyId)
      : floors;

  const hasActiveFilters = filters.propertyId || filters.buildingId || filters.floorId || filters.status;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Occupancy</h1>
          <p className="page-subtitle">
            Live unit occupancy across every property, building and floor.
          </p>
        </div>
        {(hasActiveFilters || (dataLoading && hasLoaded)) && (
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {dataLoading && hasLoaded && <InlineRefreshing label="Updating occupancy…" />}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="btn-secondary"
              >
                <ResetIcon /> Clear filters
              </button>
            )}
          </div>
        )}
      </div>

      {/* Summary Cards */}
      <div className={`grid grid-cols-2 gap-4 transition-opacity lg:grid-cols-5 ${dataLoading && hasLoaded ? 'opacity-60' : ''}`}>
        <StatCard
          label="Total Units"
          value={summary.totalUnits}
          icon={BuildingUnitsIcon}
          color="bg-blue-500"
        />
        <StatCard
          label="Occupied"
          value={summary.occupiedUnits}
          icon={OccupiedIcon}
          color="bg-indigo-500"
          trend={`${summary.occupancyRate}% occupancy`}
        />
        <StatCard
          label="Available"
          value={summary.vacantUnits}
          icon={VacantIcon}
          color="bg-green-500"
        />
        <StatCard
          label="Maintenance"
          value={summary.maintenanceUnits}
          icon={MaintenanceIcon}
          color="bg-amber-500"
        />
        <StatCard
          label="Occupancy Rate"
          value={`${summary.occupancyRate.toFixed(1)}%`}
          icon={RateIcon}
          color={summary.occupancyRate >= 80 ? 'bg-green-600' : summary.occupancyRate >= 50 ? 'bg-amber-600' : 'bg-red-600'}
          isRate
          className="col-span-2 lg:col-span-1"
        />
      </div>

      {/* Filters */}
      <div className="toolbar">
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="form-group mb-0">
            <label htmlFor="occProperty" className="label">Property</label>
            <select
              id="occProperty"
              className="input"
              value={filters.propertyId}
              onChange={(e: Event) => handleFilterChange('propertyId', (e.currentTarget as HTMLSelectElement).value)}
            >
              <option value="">All properties</option>
              {properties.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div className="form-group mb-0">
            <label htmlFor="occBuilding" className="label">Building</label>
            <select
              id="occBuilding"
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
            <label htmlFor="occFloor" className="label">Floor</label>
            <select
              id="occFloor"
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
          <div className="form-group mb-0">
            <label htmlFor="occStatus" className="label">Status</label>
            <select
              id="occStatus"
              className="input"
              value={filters.status}
              onChange={(e: Event) => handleFilterChange('status', (e.currentTarget as HTMLSelectElement).value)}
            >
              <option value="">All statuses</option>
              <option value="vacant">Available</option>
              <option value="occupied">Occupied</option>
              <option value="maintenance">Maintenance</option>
            </select>
          </div>
        </div>
      </div>

      {/* Unit Cards Grid */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Units <span className="ml-1 text-ink-400">({units.length})</span></h2>
          <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-ink-500 dark:text-ink-400">
            {dataLoading && hasLoaded && <InlineRefreshing />}
            <LegendItem color="bg-emerald-500" label="Available" />
            <LegendItem color="bg-brand-600" label="Occupied" />
            <LegendItem color="bg-amber-500" label="Maintenance" />
          </div>
        </div>
        {!hasLoaded ? (
          <DataSectionLoading variant="cards" rows={8} />
        ) : units.length === 0 ? (
          <div className="p-12">
            <EmptyState
              illustration={EmptyIllustrations.Units}
              title="No units found"
              description={
                hasActiveFilters
                  ? 'Try adjusting your filters to see more units.'
                  : 'No rental units have been added yet. Create units from the Units page.'
              }
              primaryAction={!hasActiveFilters ? { label: 'Add Unit', onClick: () => window.location.href = '/units' } : undefined}
              secondaryAction={hasActiveFilters ? { label: 'Clear Filters', onClick: handleResetFilters } : undefined}
            />
          </div>
        ) : (
          <div className={`p-4 transition-opacity ${dataLoading ? 'opacity-60' : ''}`} aria-busy={dataLoading || undefined}>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {units.map(unit => (
                <UnitCard key={unit.id} unit={unit} onClick={() => openUnitDetail(unit)} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Unit Detail Modal */}
      <Modal
        isOpen={showDetailModal}
        onClose={() => setShowDetailModal(false)}
        title="Unit Details"
        size="lg"
      >
        {selectedUnit && (
          <UnitDetailModal
            unit={selectedUnit}
            onOnboardTenant={openOnboardingWizard}
            onClose={() => setShowDetailModal(false)}
          />
        )}
      </Modal>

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

function StatCard({
  label,
  value,
  icon: Icon,
  color,
  trend,
  isRate = false,
  className = '',
}: {
  label: string;
  value: number | string;
  icon: (props: { className?: string }) => preact.JSX.Element;
  color: string;
  trend?: string;
  isRate?: boolean;
  className?: string;
}) {
  return (
    <div className={`stat-card ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="stat-label">{label}</p>
          <p className={`stat-value mt-1 truncate ${isRate ? 'text-2xl' : 'text-xl sm:text-2xl'}`}>
            {value}
          </p>
          {trend && <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">{trend}</p>}
        </div>
        <span className="stat-icon">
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
  const statusColors = {
    vacant: { bg: 'bg-emerald-500', badge: 'badge-success', text: 'Available' },
    occupied: { bg: 'bg-brand-600', badge: 'badge-info', text: 'Occupied' },
    maintenance: { bg: 'bg-amber-500', badge: 'badge-warning', text: 'Maintenance' },
  };

  const status = statusColors[unit.occupancy_status];

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative cursor-pointer rounded-xl border border-ink-200/90 bg-white p-4 text-left shadow-card transition-all hover:border-ink-300 hover:shadow-md dark:border-ink-800 dark:bg-ink-900 dark:hover:border-ink-700"
      aria-label={`View unit ${unit.unit_number} details`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-[15px] font-semibold text-ink-900 dark:text-white">{unit.unit_number}</span>
            <span className={`badge ${status.badge}`}>
              <span className={`dot ${status.bg}`} />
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

function UnitDetailModal({ 
  unit, 
  onOnboardTenant,
  onClose 
}: { 
  unit: Unit; 
  onOnboardTenant?: (unitId: string) => void;
  onClose?: () => void;
}) {
  const statusLabels: Record<string, { label: string; badge: string }> = {
    vacant: { label: 'Available', badge: 'badge-success' },
    occupied: { label: 'Occupied', badge: 'badge-info' },
    maintenance: { label: 'Maintenance', badge: 'badge-warning' },
  };

  const status = statusLabels[unit.occupancy_status];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold text-gray-900 dark:text-white">Unit {unit.unit_number}</h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {unit.property_name} · {unit.building_name} · {unit.floor_label}
          </p>
        </div>
        <span className={`badge ${status.badge} text-sm py-1.5 px-3`}>{status.label}</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Unit Info */}
        <div className="space-y-4">
          <h4 className="font-medium text-gray-900 dark:text-white border-b border-gray-200 dark:border-gray-700 pb-2">
            Unit Information
          </h4>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-gray-500 dark:text-gray-400">Unit Type</dt>
              <dd className="font-medium text-gray-900 dark:text-white capitalize">{unit.unit_type}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500 dark:text-gray-400">Monthly Rent</dt>
              <dd className="font-medium text-gray-900 dark:text-white tabular-nums">{formatCurrency(unit.monthly_rent_paisa)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500 dark:text-gray-400">Security Deposit</dt>
              <dd className="font-medium text-gray-900 dark:text-white tabular-nums">{formatCurrency(unit.security_deposit_paisa)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500 dark:text-gray-400">Current Status</dt>
              <dd className="font-medium">
                <span className={`badge ${status.badge}`}>{status.label}</span>
              </dd>
            </div>
          </dl>
        </div>

        {/* Location Hierarchy */}
        <div className="space-y-4">
          <h4 className="font-medium text-gray-900 dark:text-white border-b border-gray-200 dark:border-gray-700 pb-2">
            Location
          </h4>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-gray-500 dark:text-gray-400">Property</dt>
              <dd className="font-medium text-gray-900 dark:text-white truncate">{unit.property_name}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500 dark:text-gray-400">Building</dt>
              <dd className="font-medium text-gray-900 dark:text-white truncate">{unit.building_name}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500 dark:text-gray-400">Floor</dt>
              <dd className="font-medium text-gray-900 dark:text-white">{unit.floor_label}</dd>
            </div>
          </dl>
        </div>

        {/* Tenant Info (if occupied) */}
        {unit.occupancy_status === 'occupied' && unit.tenant_name && (
          <div className="md:col-span-2 space-y-4 p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
            <h4 className="font-medium text-gray-900 dark:text-white flex items-center gap-2">
              <UserIcon className="w-5 h-5 text-green-600 dark:text-green-400" />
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
                  <dd className="font-medium text-ink-900 dark:text-white">{unit.start_date}</dd>
                </div>
              )}
              {unit.agreement_id && unit.end_date && (
                <div className="min-w-0">
                  <dt className="text-ink-500 dark:text-ink-400">Agreement End</dt>
                  <dd className="font-medium text-ink-900 dark:text-white">{unit.end_date}</dd>
                </div>
              )}
            </dl>
            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 pt-2 border-t border-green-200 dark:border-green-800">
              <button
                type="button"
                className="btn-secondary text-sm"
                onClick={() => window.location.href = `/agreements?unit=${unit.id}`}
              >
                <DocumentIcon /> View Agreement
              </button>
              <button
                type="button"
                className="btn-secondary text-sm"
                onClick={() => window.location.href = `/invoices?unit=${unit.id}`}
              >
                <DocumentCurrencyIcon /> View Invoices
              </button>
            </div>
          </div>
        )}

        {/* Maintenance Info (if maintenance) */}
        {unit.occupancy_status === 'maintenance' && (
          <div className="md:col-span-2 space-y-4 p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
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
              onClick={() => window.location.href = `/units`}
            >
              <EditIcon /> Edit Unit Status
            </button>
          </div>
        )}

        {/* Vacant Info (if vacant) */}
        {unit.occupancy_status === 'vacant' && (
          <div className="md:col-span-2 space-y-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
            <h4 className="font-medium text-gray-900 dark:text-white flex items-center gap-2">
              <CheckCircleIcon className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              Available for Rent
            </h4>
            <p className="text-sm text-gray-700 dark:text-gray-300">
              This unit is currently vacant and ready for a new tenant.
            </p>
            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 pt-2 border-t border-blue-200 dark:border-blue-800">
              <button
                type="button"
                className="btn-primary text-sm"
                onClick={() => { onOnboardTenant?.(unit.id); onClose?.(); }}
              >
                <UserPlusIcon /> Onboard Tenant
              </button>
              <button
                type="button"
                className="btn-secondary text-sm"
                onClick={() => window.location.href = `/agreements?unit=${unit.id}`}
              >
                <PlusIcon /> Create Agreement
              </button>
              <button
                type="button"
                className="btn-secondary text-sm"
                onClick={() => window.location.href = `/units`}
              >
                <EditIcon /> Edit Unit
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Icons
function BuildingUnitsIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7a2 2 0 012-2h12a2 2 0 012 2v12H4V7zm4 4h2m4 0h2m-8 4h2m4 0h2" /></svg>;
}

function OccupiedIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>;
}

function VacantIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
}

function MaintenanceIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>;
}

function RateIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>;
}

function ResetIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>;
}

function ChevronRightIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>;
}

function UserIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>;
}

function UserPlusIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>;
}

function ToolIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>;
}

function CheckCircleIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
}

function DocumentIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>;
}

function DocumentCurrencyIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>;
}

function PlusIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>;
}

function EditIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>;
}