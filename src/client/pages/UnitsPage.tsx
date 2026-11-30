import { useState, useEffect } from 'preact/hooks';
import { unitApi, floorApi, buildingApi, propertyApi } from '../utils/api';
import { formatCurrency, takaInputToPaisa } from '../../shared/utils';
import { showToast } from '../components/Toaster';
import { PageSkeleton } from '../components/LoadingSpinner';
import { Modal, FormField, FormGrid, FormSection, FormActions, Input, Select } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';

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
  const [units, setUnits] = useState<Unit[]>([]);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ status: '', propertyId: '', buildingId: '', floorId: '' });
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

  const loadData = async () => {
    try {
      setLoading(true);
      const [unitsRes, floorsRes, buildingsRes, propsRes] = await Promise.all([
        unitApi.list(filters),
        floorApi.list(),
        buildingApi.list(),
        propertyApi.list(),
      ]);
      if (unitsRes.success) setUnits(unitsRes.data.units);
      if (floorsRes.success) setFloors(floorsRes.data.floors);
      if (buildingsRes.success) setBuildings(buildingsRes.data.buildings);
      if (propsRes.success) setProperties(propsRes.data.properties);
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to load data', message: error.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filters.status, filters.propertyId, filters.buildingId, filters.floorId]);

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
          loadData();
        }
      } else {
        const res = await unitApi.create(data);
        if (res.success) {
          showToast({ type: 'success', title: 'Unit created' });
          loadData();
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
        loadData();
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
        loadData();
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to delete', message: error.message });
    }
    setShowDeleteConfirm(null);
  };

  if (loading) return <PageSkeleton variant="units" />;

  return (
    <div className="space-y-6">
      <div className="page-header flex flex-col sm:flex-row sm:items-center gap-4">
        <h1 className="page-title">Rental Units</h1>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={openCreateFloorModal} className="btn-secondary">
            <PlusIcon className="w-4 h-4 mr-1.5" /> Add Floor
          </button>
          <button type="button" onClick={openCreateModal} className="btn-primary">
            <PlusIcon className="w-5 h-5 mr-2" /> Add Unit
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="form-group mb-0">
            <label htmlFor="status" className="label">Status</label>
            <select id="status" className="input" value={filters.status} onChange={(e: Event) => setFilters({ ...filters, status: (e.currentTarget as HTMLSelectElement).value })}>
              <option value="">All Statuses</option>
              <option value="vacant">Vacant</option>
              <option value="occupied">Occupied</option>
              <option value="maintenance">Maintenance</option>
            </select>
          </div>
          <div className="form-group mb-0">
            <label htmlFor="property" className="label">Property</label>
            <select id="property" className="input" value={filters.propertyId} onChange={(e: Event) => setFilters({ ...filters, propertyId: (e.currentTarget as HTMLSelectElement).value, buildingId: '', floorId: '' })}>
              <option value="">All Properties</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div className="form-group mb-0">
            <label htmlFor="building" className="label">Building</label>
            <select id="building" className="input" value={filters.buildingId} onChange={(e: Event) => setFilters({ ...filters, buildingId: (e.currentTarget as HTMLSelectElement).value, floorId: '' })}>
              <option value="">All Buildings</option>
              {visibleBuildings.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
          <div className="form-group mb-0">
            <label htmlFor="floor" className="label">Floor</label>
            <select id="floor" className="input" value={filters.floorId} onChange={(e: Event) => setFilters({ ...filters, floorId: (e.currentTarget as HTMLSelectElement).value })}>
              <option value="">All Floors</option>
              {visibleFloors.map((floor) => (
                <option key={floor.id} value={floor.id}>{floor.building_name} - {floor.floor_label}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Units Table */}
      <div className="card">
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Unit</th>
                <th>Property / Building / Floor</th>
                <th>Type</th>
                <th>Monthly Rent</th>
                <th>Deposit</th>
                <th>Status</th>
                <th className="w-24">Actions</th>
              </tr>
            </thead>
            <tbody>
              {units.map((unit) => (
                <tr key={unit.id}>
                  <td className="font-medium">{unit.unit_number}</td>
                  <td>
                    <div className="font-medium">{unit.property_name}</div>
                    <div className="text-sm text-gray-500 dark:text-gray-400">{unit.building_name} · {unit.floor_label}</div>
                  </td>
                  <td><span className="badge badge-gray">{unit.unit_type}</span></td>
                  <td className="money">{formatCurrency(unit.monthly_rent_paisa)}</td>
                  <td className="money">{formatCurrency(unit.security_deposit_paisa)}</td>
                  <td><span className={`badge ${getStatusBadge(unit.occupancy_status)}`}>{unit.occupancy_status}</span></td>
                  <td>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => openEditModal(unit)} className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Edit">
                        <EditIcon className="w-4 h-4 text-gray-400" />
                      </button>
                      <button type="button" onClick={() => setShowDeleteConfirm(unit.id)} className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Delete">
                        <TrashIcon className="w-4 h-4 text-gray-400 hover:text-red-500" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {units.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-gray-500 dark:text-gray-400">
                    No units found. Click "Add Unit" to create one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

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
