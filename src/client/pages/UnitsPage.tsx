import { useState, useEffect } from 'preact/hooks';
import { unitApi, floorApi, buildingApi, propertyApi } from '../utils/api';
import { formatCurrency, takaInputToPaisa } from '../../shared/utils';
import { showToast } from '../components/Toaster';
import { Modal, FormField, FormGrid, FormSection, FormActions, Input, Select } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MobileCardList } from '../components/MobileCardList';
import { TenantOnboardingWizard } from '../components/TenantOnboardingWizard';
import { DataSectionLoading, InlineRefreshing } from '../components/InlineLoading';
import { useInlineQuery } from '../hooks/useInlineQuery';

interface Unit {
  id: string;
  unit_number: string;
  unit_type: string;
  monthly_rent_paisa: number;
  security_deposit_paisa: number;
  occupancy_status: string;
  floor_label: string;
  building_name: string;
  property_name: string;
  floor_id: string;
}

interface Floor {
  id: string;
  floor_label: string;
  building_id: string;
  building_name: string;
  property_id: string;
}

interface Building {
  id: string;
  name: string;
  property_id: string;
}

interface Property {
  id: string;
  name: string;
}

export function UnitsPage() {
  const [floors, setFloors] = useState<Floor[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [referenceLoading, setReferenceLoading] = useState(true);
  const [filters, setFilters] = useState({ status: '', propertyId: '', buildingId: '', floorId: '' });

  const unitsQuery = useInlineQuery(
    async () => {
      const res = await unitApi.list(filters);
      return res.success ? (res.data.units as Unit[]) : [];
    },
    [filters.status, filters.propertyId, filters.buildingId, filters.floorId],
    {
      initialData: [] as Unit[],
      onError: (error: any) => {
        showToast({ type: 'error', title: 'Failed to load units', message: error.message });
      },
    }
  );
  const { data: units, initialLoading, refreshing, reload } = unitsQuery;

  const [showModal, setShowModal] = useState(false);
  const [showFloorModal, setShowFloorModal] = useState(false);
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [unitForm, setUnitForm] = useState({
    floorId: '',
    unitNumber: '',
    unitType: 'apartment',
    monthlyRentPaisa: 0,
    securityDepositPaisa: 0,
  });
  const [floorForm, setFloorForm] = useState({
    buildingId: '',
    floorLabel: '',
    sortOrder: 0,
  });
  const [showOnboardingWizard, setShowOnboardingWizard] = useState(false);
  const [onboardingUnitId, setOnboardingUnitId] = useState<string | null>(null);

  const handleOnboardingSuccess = (result: { tenantId: string; agreementId: string; unitId: string }) => {
    showToast({ type: 'success', title: 'Tenant onboarded successfully' });
    reload();
    loadReferenceData();
  };

  const openOnboardingWizard = (unitId: string) => {
    setOnboardingUnitId(unitId);
    setShowOnboardingWizard(true);
  };

  const loadReferenceData = async () => {
    try {
      const [floorsRes, buildingsRes, propsRes] = await Promise.all([
        floorApi.list(),
        buildingApi.list(),
        propertyApi.list(),
      ]);
      if (floorsRes.success) setFloors(floorsRes.data.floors);
      if (buildingsRes.success) setBuildings(buildingsRes.data.buildings);
      if (propsRes.success) setProperties(propsRes.data.properties);
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to load unit options', message: error.message });
    } finally {
      setReferenceLoading(false);
    }
  };

  useEffect(() => {
    loadReferenceData();
  }, []);

  const visibleBuildings = filters.propertyId
    ? buildings.filter((b) => b.property_id === filters.propertyId)
    : buildings;

  const visibleFloors = filters.buildingId
    ? floors.filter((f) => f.building_id === filters.buildingId)
    : filters.propertyId
      ? floors.filter((f) => f.property_id === filters.propertyId)
      : floors;

  const openCreateModal = () => {
    if (floors.length === 0) {
      showToast({ type: 'warning', title: 'Add a floor first', message: 'Create a floor before adding rental units.' });
      openCreateFloorModal();
      return;
    }
    setEditingUnit(null);
    setUnitForm({ floorId: floors[0]?.id || '', unitNumber: '', unitType: 'apartment', monthlyRentPaisa: 0, securityDepositPaisa: 0 });
    setShowModal(true);
  };

  const openCreateFloorModal = () => {
    if (buildings.length === 0) {
      showToast({ type: 'warning', title: 'Add a building first', message: 'Go to Properties to create a property and building first.' });
      return;
    }
    setFloorForm({ buildingId: buildings[0]?.id || '', floorLabel: '', sortOrder: 0 });
    setShowFloorModal(true);
  };

  const openEditModal = (unit: Unit) => {
    setEditingUnit(unit);
    setUnitForm({
      floorId: unit.floor_id,
      unitNumber: unit.unit_number,
      unitType: unit.unit_type,
      monthlyRentPaisa: unit.monthly_rent_paisa,
      securityDepositPaisa: unit.security_deposit_paisa,
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    try {
      const data = {
        floorId: unitForm.floorId,
        unitNumber: unitForm.unitNumber,
        unitType: unitForm.unitType,
        monthlyRentPaisa: unitForm.monthlyRentPaisa,
        securityDepositPaisa: unitForm.securityDepositPaisa,
      };
      if (editingUnit) {
        const res = await unitApi.update(editingUnit.id, data);
        if (res.success) {
          showToast({ type: 'success', title: 'Unit updated' });
          reload();
        }
      } else {
        const res = await unitApi.create(data);
        if (res.success) {
          showToast({ type: 'success', title: 'Unit created' });
          reload();
        }
      }
      setShowModal(false);
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to save', message: error.message });
    }
  };

  const handleFloorSubmit = async (e: Event) => {
    e.preventDefault();
    try {
      const res = await floorApi.create(floorForm);
      if (res.success) {
        showToast({ type: 'success', title: 'Floor added' });
        setShowFloorModal(false);
        reload();
        loadReferenceData();
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to create floor', message: error.message });
    }
  };

  const handleDelete = async (unitId: string) => {
    try {
      const res = await unitApi.delete(unitId);
      if (res.success) {
        showToast({ type: 'success', title: 'Unit deleted' });
        reload();
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to delete', message: error.message });
    }
    setShowDeleteConfirm(null);
  };

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">Rental units</h1>
          <p className="page-subtitle">Every unit across your buildings, with rent, deposit and occupancy status.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={openCreateFloorModal} className="btn-secondary" disabled={referenceLoading}>
            <PlusIcon /> Add floor
          </button>
          <button type="button" onClick={openCreateModal} className="btn-primary" disabled={referenceLoading}>
            <PlusIcon /> Add unit
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="toolbar">
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="form-group mb-0 min-w-0">
            <label htmlFor="status" className="label">Status</label>
            <select id="status" className="input" value={filters.status} onChange={(e: Event) => setFilters({ ...filters, status: (e.currentTarget as HTMLSelectElement).value })}>
              <option value="">All statuses</option>
              <option value="vacant">Vacant</option>
              <option value="occupied">Occupied</option>
              <option value="maintenance">Maintenance</option>
            </select>
          </div>
          <div className="form-group mb-0 min-w-0">
            <label htmlFor="property" className="label">Property</label>
            <select id="property" className="input" value={filters.propertyId} onChange={(e: Event) => setFilters({ ...filters, propertyId: (e.currentTarget as HTMLSelectElement).value, buildingId: '', floorId: '' })}>
              <option value="">All properties</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div className="form-group mb-0 min-w-0">
            <label htmlFor="building" className="label">Building</label>
            <select id="building" className="input" value={filters.buildingId} onChange={(e: Event) => setFilters({ ...filters, buildingId: (e.currentTarget as HTMLSelectElement).value, floorId: '' })}>
              <option value="">All buildings</option>
              {visibleBuildings.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
          <div className="form-group mb-0 min-w-0">
            <label htmlFor="floor" className="label">Floor</label>
            <select id="floor" className="input" value={filters.floorId} onChange={(e: Event) => setFilters({ ...filters, floorId: (e.currentTarget as HTMLSelectElement).value })}>
              <option value="">All floors</option>
              {visibleFloors.map((floor) => (
                <option key={floor.id} value={floor.id}>{floor.building_name} - {floor.floor_label}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex flex-shrink-0 items-center justify-end gap-2 whitespace-nowrap pb-1.5 pl-1 text-[12px] text-ink-500 dark:text-ink-400">
          {refreshing ? <InlineRefreshing /> : initialLoading ? 'Loading…' : `${units.length} unit${units.length === 1 ? '' : 's'}`}
        </div>
      </div>

      {/* Units Table */}
      <div className="card hidden lg:block">
        <div className="table-container">
          {initialLoading || (refreshing && units.length === 0) ? (
            <DataSectionLoading variant="table" columns={7} />
          ) : (
            <table className={`table transition-opacity ${refreshing ? 'opacity-60' : ''}`} aria-busy={refreshing || undefined}>
              <thead>
                <tr>
                  <th>Unit</th>
                  <th>Property / building / floor</th>
                  <th>Type</th>
                  <th className="text-right">Monthly rent</th>
                  <th className="text-right">Deposit</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {units.map((unit) => (
                  <tr key={unit.id}>
                    <td className="cell-primary whitespace-nowrap">{unit.unit_number}</td>
                    <td>
                      <div className="text-[13px] text-ink-900 dark:text-ink-100">{unit.property_name}</div>
                      <div className="cell-muted">{unit.building_name} · {unit.floor_label}</div>
                    </td>
                    <td><span className="badge badge-gray capitalize">{unit.unit_type}</span></td>
                    <td className="money whitespace-nowrap text-right">{formatCurrency(unit.monthly_rent_paisa)}</td>
                    <td className="money whitespace-nowrap text-right text-ink-500 dark:text-ink-400">{formatCurrency(unit.security_deposit_paisa)}</td>
                    <td><span className={`badge ${getStatusBadge(unit.occupancy_status)}`}>{unit.occupancy_status}</span></td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        {unit.occupancy_status === 'vacant' && (
                          <button
                            type="button"
                            onClick={() => { openOnboardingWizard(unit.id); }}
                            className="btn-icon h-8 w-8"
                            aria-label="Onboard tenant"
                            title="Onboard tenant"
                          >
                            <UserPlusIcon />
                          </button>
                        )}
                        <button type="button" onClick={() => openEditModal(unit)} className="btn-icon h-8 w-8" aria-label="Edit unit" title="Edit unit">
                          <EditIcon />
                        </button>
                        <button type="button" onClick={() => setShowDeleteConfirm(unit.id)} className="btn-icon h-8 w-8 text-red-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:border-red-500/30 dark:hover:bg-red-500/10" aria-label="Delete unit" title="Delete unit">
                          <TrashIcon />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {units.length === 0 && !initialLoading && !refreshing && (
                  <tr>
                    <td colSpan={7} className="py-12">
                      <div className="empty-state">
                        <div className="empty-state-icon">
                          <DoorIcon />
                        </div>
                        <p className="empty-state-title">No units found</p>
                        <p className="empty-state-description">Add floors and units to a property so you can start renting them out.</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Mobile Unit Cards */}
      <MobileCardList
        items={units}
        renderCard={(unit) => (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <span className="cell-primary">{unit.unit_number}</span>
              <span className={`badge ${getStatusBadge(unit.occupancy_status)}`}>{unit.occupancy_status}</span>
            </div>
            <p className="text-[12.5px] text-ink-500 dark:text-ink-400">
              {unit.property_name} · {unit.building_name} · {unit.floor_label}
            </p>
            <div className="flex items-end justify-between gap-3 border-t border-ink-100 pt-2.5 dark:border-ink-800">
              <div className="min-w-0">
                <span className="text-[11px] uppercase tracking-wide text-ink-400 dark:text-ink-500">Monthly rent</span>
                <div className="money whitespace-nowrap text-[13px]">{formatCurrency(unit.monthly_rent_paisa)}</div>
              </div>
              <div className="min-w-0 text-right">
                <span className="text-[11px] uppercase tracking-wide text-ink-400 dark:text-ink-500">Deposit</span>
                <div className="money whitespace-nowrap text-[13px] text-ink-500 dark:text-ink-400">{formatCurrency(unit.security_deposit_paisa)}</div>
              </div>
            </div>
          </div>
        )}
        secondaryActions={(unit) => [
          ...(unit.occupancy_status === 'vacant' ? [{
            label: 'Onboard tenant',
            icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>`,
            onClick: () => openOnboardingWizard(unit.id),
          }] : []),
          {
            label: 'Edit unit',
            icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>`,
            onClick: () => openEditModal(unit),
          },
          {
            label: 'Delete unit',
            icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>`,
            onClick: () => setShowDeleteConfirm(unit.id),
            danger: true,
          },
        ]}
        emptyState={
          <div className="empty-state">
            <div className="empty-state-icon">
              <DoorIcon />
            </div>
            <p className="empty-state-title">No units found</p>
            <p className="empty-state-description">Add floors and units to a property so you can start renting them out.</p>
          </div>
        }
        loading={initialLoading}
        refreshing={refreshing}
        getKey={(unit) => unit.id}
      />

      {/* Unit Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editingUnit ? 'Edit Unit' : 'Add Unit'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormSection title="Unit Information">
            <FormField label="Floor" required>
              <Select
                id="floorId"
                value={unitForm.floorId}
                onChange={(e: Event) => setUnitForm({ ...unitForm, floorId: (e.currentTarget as HTMLSelectElement).value })}
                required
              >
                {floors.map((floor) => (
                  <option key={floor.id} value={floor.id}>{floor.building_name} - {floor.floor_label}</option>
                ))}
              </Select>
            </FormField>
            <FormGrid columns={2}>
              <FormField label="Unit Number" required>
                <Input
                  id="unitNumber"
                  type="text"
                  value={unitForm.unitNumber}
                  onChange={(e: Event) => setUnitForm({ ...unitForm, unitNumber: (e.currentTarget as HTMLInputElement).value })}
                  placeholder="101"
                  required
                />
              </FormField>
              <FormField label="Unit Type" required>
                <Select
                  id="unitType"
                  value={unitForm.unitType}
                  onChange={(e: Event) => setUnitForm({ ...unitForm, unitType: (e.currentTarget as HTMLSelectElement).value })}
                  required
                >
                  <option value="apartment">Apartment</option>
                  <option value="office">Office</option>
                  <option value="shop">Shop</option>
                  <option value="warehouse">Warehouse</option>
                  <option value="other">Other</option>
                </Select>
              </FormField>
            </FormGrid>
            <FormGrid columns={2}>
              <FormField label="Monthly Rent (৳)" required>
                <Input
                  id="monthlyRentPaisa"
                  type="number"
                  value={unitForm.monthlyRentPaisa / 100}
                  onChange={(e: Event) => setUnitForm({ ...unitForm, monthlyRentPaisa: takaInputToPaisa((e.currentTarget as HTMLInputElement).value) })}
                  placeholder="25000"
                  required
                  min="0"
                  step="1"
                />
              </FormField>
              <FormField label="Security Deposit (৳)">
                <Input
                  id="securityDepositPaisa"
                  type="number"
                  value={unitForm.securityDepositPaisa / 100}
                  onChange={(e: Event) => setUnitForm({ ...unitForm, securityDepositPaisa: takaInputToPaisa((e.currentTarget as HTMLInputElement).value) })}
                  placeholder="50000"
                  min="0"
                  step="1"
                />
              </FormField>
            </FormGrid>
          </FormSection>

          <FormActions>
            <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">{editingUnit ? 'Update' : 'Create'}</button>
          </FormActions>
        </form>
      </Modal>

      {/* Floor Modal */}
      <Modal isOpen={showFloorModal} onClose={() => setShowFloorModal(false)} title="Add Floor">
        <form onSubmit={handleFloorSubmit} className="space-y-4">
          <FormSection title="Floor Information">
            <FormField label="Building" required>
              <Select
                id="floorBuildingId"
                value={floorForm.buildingId}
                onChange={(e: Event) => setFloorForm({ ...floorForm, buildingId: (e.currentTarget as HTMLSelectElement).value })}
                required
              >
                {buildings.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </Select>
            </FormField>
            <FormGrid columns={2}>
              <FormField label="Floor Label" required>
                <Input
                  id="unitFloorLabel"
                  type="text"
                  value={floorForm.floorLabel}
                  onChange={(e: Event) => setFloorForm({ ...floorForm, floorLabel: (e.currentTarget as HTMLInputElement).value })}
                  placeholder="2nd Floor"
                  required
                />
              </FormField>
              <FormField label="Sort Order">
                <Input
                  id="unitFloorSortOrder"
                  type="number"
                  value={floorForm.sortOrder}
                  onChange={(e: Event) => setFloorForm({ ...floorForm, sortOrder: parseInt((e.currentTarget as HTMLInputElement).value, 10) || 0 })}
                  min="0"
                />
              </FormField>
            </FormGrid>
          </FormSection>

          <FormActions>
            <button type="button" onClick={() => setShowFloorModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Create Floor</button>
          </FormActions>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(null)}
        onConfirm={() => handleDelete(showDeleteConfirm!)}
        title="Delete Unit"
        message="Are you sure you want to delete this unit? This action cannot be undone."
        confirmText="Delete"
        confirmClass="btn-danger"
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

function getStatusBadge(status: string) {
  switch (status) {
    case 'occupied': return 'badge-success';
    case 'vacant': return 'badge-gray';
    case 'maintenance': return 'badge-warning';
    default: return 'badge-gray';
  }
}

function PlusIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>;
}

function EditIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>;
}

function TrashIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>;
}

function DoorIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M3 21h18M6 21V4a1 1 0 011-1h10a1 1 0 011 1v17M14 12h.01" /></svg>;
}

function UserPlusIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>;
}
