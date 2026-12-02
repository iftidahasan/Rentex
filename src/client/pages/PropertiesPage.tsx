import { useState, useEffect, useRef } from 'preact/hooks';
import { propertyApi, ownerApi, buildingApi, floorApi } from '../utils/api';
import { showToast } from '../components/Toaster';
import { PageSkeleton } from '../components/LoadingSpinner';
import { InlineRefreshing } from '../components/InlineLoading';
import { Modal, FormField, FormGrid, FormSection, FormActions, Input, Select, Textarea } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface Property {
  id: string;
  name: string;
  property_type: string;
  address: string;
  status: string;
  owner_id: string;
  owner_name: string;
  created_at: string;
}

interface Owner {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  notes?: string | null;
}

interface Building {
  id: string;
  name: string;
  property_id: string;
  address?: string | null;
  notes?: string | null;
  floor_count: number;
  unit_count: number;
  occupied_units: number;
}

export function PropertiesPage() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [owners, setOwners] = useState<Owner[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const buildingRequestId = useRef(0);

  const [showPropertyModal, setShowPropertyModal] = useState(false);
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);

  const [showBuildingModal, setShowBuildingModal] = useState(false);
  const [editingBuilding, setEditingBuilding] = useState<Building | null>(null);
  const [showDeleteBuildingConfirm, setShowDeleteBuildingConfirm] = useState<string | null>(null);

  const [showFloorModal, setShowFloorModal] = useState(false);
  const [floorForm, setFloorForm] = useState({ buildingId: '', floorLabel: '', sortOrder: 0 });

  const [showOwnersModal, setShowOwnersModal] = useState(false);
  const [editingOwner, setEditingOwner] = useState<Owner | null>(null);
  const [ownerForm, setOwnerForm] = useState({ name: '', phone: '', email: '', notes: '' });

  const [propertyForm, setPropertyForm] = useState({
    ownerId: '',
    name: '',
    propertyType: 'residential',
    address: '',
    status: 'active',
  });

  const [buildingForm, setBuildingForm] = useState({
    name: '',
    address: '',
    notes: '',
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [propsRes, ownersRes] = await Promise.all([
        propertyApi.list(),
        ownerApi.list(),
      ]);
      if (propsRes.success) {
        const list = propsRes.data.properties as Property[];
        setProperties(list);
        if (list.length > 0 && !selectedProperty) {
          setSelectedProperty(list[0]);
          loadBuildings(list[0].id);
        } else if (selectedProperty) {
          const updated = list.find((p) => p.id === selectedProperty.id) || null;
          setSelectedProperty(updated);
          if (updated) loadBuildings(updated.id);
        }
      }
      if (ownersRes.success) setOwners(ownersRes.data.owners);
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to load data', message: error.message });
    } finally {
      setLoading(false);
      setHasLoaded(true);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const loadBuildings = async (propertyId: string) => {
    const requestId = ++buildingRequestId.current;
    try {
      const res = await buildingApi.list(propertyId);
      if (requestId === buildingRequestId.current && res.success) setBuildings(res.data.buildings);
    } catch (error: any) {
      if (requestId === buildingRequestId.current) {
        showToast({ type: 'error', title: 'Failed to load buildings', message: error.message });
      }
    }
  };

  const handlePropertyClick = (property: Property) => {
    setSelectedProperty(property);
    loadBuildings(property.id);
  };

  const openCreateModal = () => {
    if (owners.length === 0) {
      showToast({ type: 'warning', title: 'Add an owner first', message: 'Create a property owner before adding a property.' });
      openOwnersModal();
      return;
    }
    setEditingProperty(null);
    setPropertyForm({ ownerId: owners[0]?.id || '', name: '', propertyType: 'residential', address: '', status: 'active' });
    setShowPropertyModal(true);
  };

  const openEditModal = (property: Property) => {
    setEditingProperty(property);
    setPropertyForm({
      ownerId: property.owner_id,
      name: property.name,
      propertyType: property.property_type,
      address: property.address,
      status: property.status,
    });
    setShowPropertyModal(true);
  };

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    try {
      if (editingProperty) {
        const res = await propertyApi.update(editingProperty.id, propertyForm);
        if (res.success) {
          showToast({ type: 'success', title: 'Property updated' });
          loadData();
        }
      } else {
        const res = await propertyApi.create(propertyForm);
        if (res.success) {
          showToast({ type: 'success', title: 'Property created' });
          loadData();
        }
      }
      setShowPropertyModal(false);
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to save', message: error.message });
    }
  };

  const handleDelete = async (propertyId: string) => {
    try {
      const res = await propertyApi.delete(propertyId);
      if (res.success) {
        showToast({ type: 'success', title: 'Property deleted' });
        if (selectedProperty?.id === propertyId) {
          setSelectedProperty(null);
          setBuildings([]);
        }
        loadData();
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to delete', message: error.message });
    }
    setShowDeleteConfirm(null);
  };

  // Building handlers
  const openBuildingCreateModal = () => {
    if (!selectedProperty) return;
    setEditingBuilding(null);
    setBuildingForm({ name: '', address: '', notes: '' });
    setShowBuildingModal(true);
  };

  const openBuildingEditModal = (building: Building) => {
    setEditingBuilding(building);
    setBuildingForm({
      name: building.name,
      address: building.address || '',
      notes: building.notes || '',
    });
    setShowBuildingModal(true);
  };

  const handleBuildingSubmit = async (e: Event) => {
    e.preventDefault();
    if (!selectedProperty) return;
    try {
      if (editingBuilding) {
        const res = await buildingApi.update(editingBuilding.id, {
          name: buildingForm.name,
          address: buildingForm.address || undefined,
          notes: buildingForm.notes || undefined,
        });
        if (res.success) {
          showToast({ type: 'success', title: 'Building updated' });
          loadBuildings(selectedProperty.id);
        }
      } else {
        const res = await buildingApi.create({
          propertyId: selectedProperty.id,
          name: buildingForm.name,
          address: buildingForm.address || undefined,
          notes: buildingForm.notes || undefined,
        });
        if (res.success) {
          showToast({ type: 'success', title: 'Building added' });
          loadBuildings(selectedProperty.id);
        }
      }
      setShowBuildingModal(false);
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to save building', message: error.message });
    }
  };

  const handleDeleteBuilding = async (buildingId: string) => {
    if (!selectedProperty) return;
    try {
      const res = await buildingApi.delete(buildingId);
      if (res.success) {
        showToast({ type: 'success', title: 'Building deleted' });
        loadBuildings(selectedProperty.id);
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to delete building', message: error.message });
    }
    setShowDeleteBuildingConfirm(null);
  };

  // Floor handler
  const openAddFloorModal = (building: Building) => {
    setFloorForm({
      buildingId: building.id,
      floorLabel: '',
      sortOrder: building.floor_count ?? 0,
    });
    setShowFloorModal(true);
  };

  const handleFloorSubmit = async (e: Event) => {
    e.preventDefault();
    if (!selectedProperty) return;
    try {
      const res = await floorApi.create(floorForm);
      if (res.success) {
        showToast({ type: 'success', title: 'Floor added' });
        setShowFloorModal(false);
        loadBuildings(selectedProperty.id);
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to add floor', message: error.message });
    }
  };

  // Owner handlers
  const openOwnersModal = () => {
    setEditingOwner(null);
    setOwnerForm({ name: '', phone: '', email: '', notes: '' });
    setShowOwnersModal(true);
  };

  const handleOwnerSubmit = async (e: Event) => {
    e.preventDefault();
    try {
      if (editingOwner) {
        const res = await ownerApi.update(editingOwner.id, {
          name: ownerForm.name,
          phone: ownerForm.phone,
          email: ownerForm.email || undefined,
          notes: ownerForm.notes || undefined,
        });
        if (res.success) {
          showToast({ type: 'success', title: 'Owner updated' });
        }
      } else {
        const res = await ownerApi.create({
          name: ownerForm.name,
          phone: ownerForm.phone,
          email: ownerForm.email || undefined,
          notes: ownerForm.notes || undefined,
        });
        if (res.success) {
          showToast({ type: 'success', title: 'Owner created' });
        }
      }
      setEditingOwner(null);
      setOwnerForm({ name: '', phone: '', email: '', notes: '' });
      const ownersRes = await ownerApi.list();
      if (ownersRes.success) setOwners(ownersRes.data.owners);
      loadData();
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to save owner', message: error.message });
    }
  };

  if (!hasLoaded) return <PageSkeleton variant="properties" />;

  return (
    <div className="space-y-6" aria-busy={loading || undefined}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Properties</h1>
          <p className="page-subtitle">
            {owners.length} owner{owners.length === 1 ? '' : 's'} · {properties.length} propert{properties.length === 1 ? 'y' : 'ies'} · buildings and floors in one portfolio view.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {loading && <InlineRefreshing />}
          <button type="button" onClick={openOwnersModal} className="btn-secondary">
            <UsersIcon /> Owners ({owners.length})
          </button>
          <button type="button" onClick={openCreateModal} className="btn-primary">
            <PlusIcon /> Add property
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Properties List */}
        <div className="card overflow-hidden lg:col-span-1">
          <div className="card-header">
            <div>
              <h2 className="card-title">Portfolio</h2>
              <p className="card-subtitle">Select a property to manage its buildings</p>
            </div>
          </div>
          <div className="divide-y divide-ink-100 dark:divide-ink-800">
            {properties.map((prop) => {
              const isSelected = selectedProperty?.id === prop.id;
              return (
                <div
                  key={prop.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handlePropertyClick(prop)}
                  onKeyDown={(e: KeyboardEvent) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handlePropertyClick(prop);
                    }
                  }}
                  className={`group cursor-pointer border-l-2 px-4 py-3.5 text-left transition-colors ${
                    isSelected
                      ? 'border-brand-600 bg-brand-50/60 dark:border-brand-400 dark:bg-brand-500/10'
                      : 'border-transparent hover:bg-ink-50 dark:hover:bg-ink-800/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-medium text-ink-900 dark:text-white">{prop.name}</p>
                      <p className="mt-0.5 truncate text-[12px] text-brand-700 dark:text-brand-300">{prop.owner_name}</p>
                      <p className="mt-0.5 truncate text-[12px] text-ink-500 dark:text-ink-400">{prop.address}</p>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center gap-1.5">
                    <span className={`badge ${getTypeBadge(prop.property_type)}`}>{prop.property_type}</span>
                    <span className={`badge ${getStatusBadge(prop.status)}`}>{prop.status}</span>
                  </div>
                  <div className="mt-2.5 flex items-center gap-1 border-t border-ink-100 pt-2 dark:border-ink-800">
                    <button
                      type="button"
                      onClick={(e: Event) => { e.stopPropagation(); openEditModal(prop); }}
                      className="btn-icon h-7 w-7"
                      aria-label="Edit property"
                      title="Edit property"
                    >
                      <EditIcon />
                    </button>
                    <button
                      type="button"
                      onClick={(e: Event) => { e.stopPropagation(); setShowDeleteConfirm(prop.id); }}
                      className="btn-icon h-7 w-7 text-red-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:border-red-500/30 dark:hover:bg-red-500/10"
                      aria-label="Delete property"
                      title="Delete property"
                    >
                      <TrashIcon />
                    </button>
                  </div>
                </div>
              );
            })}
            {properties.length === 0 && (
              <div className="empty-state">
                <div className="empty-state-icon">
                  <BuildingIcon />
                </div>
                <p className="empty-state-title">No properties yet</p>
                <p className="empty-state-description">Add a property to start organising buildings, floors and units.</p>
              </div>
            )}
          </div>
        </div>

        {/* Buildings List */}
        <div className="card overflow-hidden lg:col-span-2">
          <div className="card-header">
            <div className="min-w-0 flex-1">
              <h2 className="card-title truncate">
                {selectedProperty ? selectedProperty.name : 'Buildings'}
              </h2>
              <p className="card-subtitle truncate">
                {selectedProperty ? `Owner · ${selectedProperty.owner_name}` : 'Select a property to view its buildings'}
              </p>
            </div>
            {selectedProperty && (
              <button type="button" onClick={openBuildingCreateModal} className="btn-secondary btn-sm flex-shrink-0">
                <PlusIcon /> Add building
              </button>
            )}
          </div>

          {selectedProperty ? (
            <div className="p-5">
              {buildings.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon">
                    <BuildingIcon />
                  </div>
                  <p className="empty-state-title">No buildings yet</p>
                  <p className="empty-state-description">Add a building to this property, then create floors and units inside it.</p>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {buildings.map((building) => {
                    const floorCount = building.floor_count ?? 0;
                    const unitCount = building.unit_count ?? 0;
                    const occupiedUnits = building.occupied_units ?? 0;
                    const occupancyPct = unitCount > 0 ? Math.round((occupiedUnits / unitCount) * 100) : 0;
                    return (
                      <div key={building.id} className="space-y-3 rounded-lg border border-ink-200 p-4 dark:border-ink-800">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-[13.5px] font-medium text-ink-900 dark:text-white">{building.name}</p>
                            <p className="mt-0.5 text-[12px] text-ink-500 dark:text-ink-400">
                              {floorCount} floor{floorCount === 1 ? '' : 's'} · {unitCount} unit{unitCount === 1 ? '' : 's'}
                            </p>
                          </div>
                          <div className="w-28 flex-shrink-0 text-right">
                            <p className="text-[12px] font-medium tabular-nums text-ink-700 dark:text-ink-200">
                              {occupiedUnits} / {unitCount} occupied
                            </p>
                            <div className="progress mt-1.5">
                              <div className="progress-bar" style={{ width: `${occupancyPct}%` }} />
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between border-t border-ink-100 pt-2.5 dark:border-ink-800">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openAddFloorModal(building)}
                              className="btn-link text-[12px]"
                            >
                              + Add floor
                            </button>
                            <span className="text-ink-300 dark:text-ink-600">·</span>
                            <a href="/units" className="btn-link text-[12px] text-ink-500 hover:text-ink-800 dark:text-ink-400 dark:hover:text-ink-100">
                              View units
                            </a>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openBuildingEditModal(building)}
                              className="btn-icon h-7 w-7"
                              aria-label="Edit building"
                              title="Edit building"
                            >
                              <EditIcon />
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowDeleteBuildingConfirm(building.id)}
                              className="btn-icon h-7 w-7 text-red-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:border-red-500/30 dark:hover:bg-red-500/10"
                              aria-label="Delete building"
                              title="Delete building"
                            >
                              <TrashIcon />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="empty-state py-16">
              <div className="empty-state-icon">
                <BuildingIcon />
              </div>
              <p className="empty-state-title">No property selected</p>
              <p className="empty-state-description">Pick a property from the portfolio list to review its buildings and occupancy.</p>
            </div>
          )}
        </div>
      </div>

      {/* Property Modal */}
      <Modal isOpen={showPropertyModal} onClose={() => setShowPropertyModal(false)} title={editingProperty ? 'Edit Property' : 'Add Property'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormSection title="Property Information">
            <FormField label="Owner" required>
              <Select
                id="ownerId"
                value={propertyForm.ownerId}
                onChange={(e: Event) => setPropertyForm({ ...propertyForm, ownerId: (e.currentTarget as HTMLSelectElement).value })}
                required
              >
                {owners.map((owner) => (
                  <option key={owner.id} value={owner.id}>{owner.name}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Property Name" required>
              <Input
                id="name"
                type="text"
                value={propertyForm.name}
                onChange={(e: Event) => setPropertyForm({ ...propertyForm, name: (e.currentTarget as HTMLInputElement).value })}
                placeholder="Gulshan Heights"
                required
              />
            </FormField>
            <FormField label="Property Type" required>
              <Select
                id="propertyType"
                value={propertyForm.propertyType}
                onChange={(e: Event) => setPropertyForm({ ...propertyForm, propertyType: (e.currentTarget as HTMLSelectElement).value })}
                required
              >
                <option value="residential">Residential</option>
                <option value="commercial">Commercial</option>
                <option value="mixed">Mixed Use</option>
              </Select>
            </FormField>
            <FormField label="Address" required>
              <Textarea
                id="address"
                rows={3}
                value={propertyForm.address}
                onChange={(e: Event) => setPropertyForm({ ...propertyForm, address: (e.currentTarget as HTMLTextAreaElement).value })}
                placeholder="House 12, Road 45, Gulshan-1, Dhaka-1212"
                required
              />
            </FormField>
            <FormField label="Status">
              <Select
                id="status"
                value={propertyForm.status}
                onChange={(e: Event) => setPropertyForm({ ...propertyForm, status: (e.currentTarget as HTMLSelectElement).value })}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="under_construction">Under Construction</option>
              </Select>
            </FormField>
          </FormSection>

          <FormActions>
            <button type="button" onClick={() => setShowPropertyModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">{editingProperty ? 'Update' : 'Create'}</button>
          </FormActions>
        </form>
      </Modal>

      {/* Building Modal */}
      <Modal isOpen={showBuildingModal} onClose={() => setShowBuildingModal(false)} title={editingBuilding ? 'Edit Building' : 'Add Building'}>
        <form onSubmit={handleBuildingSubmit} className="space-y-4">
          <FormSection title="Building Information">
            <FormField label="Building Name" required>
              <Input
                id="buildingName"
                type="text"
                value={buildingForm.name}
                onChange={(e: Event) => setBuildingForm({ ...buildingForm, name: (e.currentTarget as HTMLInputElement).value })}
                placeholder="Tower A"
                required
              />
            </FormField>
            <FormField label="Building Address (optional)">
              <Input
                id="buildingAddress"
                type="text"
                value={buildingForm.address}
                onChange={(e: Event) => setBuildingForm({ ...buildingForm, address: (e.currentTarget as HTMLInputElement).value })}
                placeholder="Block C, Plot 12"
              />
            </FormField>
            <FormField label="Notes (optional)">
              <Textarea
                id="buildingNotes"
                rows={2}
                value={buildingForm.notes}
                onChange={(e: Event) => setBuildingForm({ ...buildingForm, notes: (e.currentTarget as HTMLTextAreaElement).value })}
              />
            </FormField>
          </FormSection>

          <FormActions>
            <button type="button" onClick={() => setShowBuildingModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">{editingBuilding ? 'Update' : 'Add Building'}</button>
          </FormActions>
        </form>
      </Modal>

      {/* Floor Modal */}
      <Modal isOpen={showFloorModal} onClose={() => setShowFloorModal(false)} title="Add Floor">
        <form onSubmit={handleFloorSubmit} className="space-y-4">
          <FormSection title="Floor Information">
            <FormGrid columns={2}>
              <FormField label="Floor Label" required>
                <Input
                  id="floorLabel"
                  type="text"
                  value={floorForm.floorLabel}
                  onChange={(e: Event) => setFloorForm({ ...floorForm, floorLabel: (e.currentTarget as HTMLInputElement).value })}
                  placeholder="1st Floor"
                  required
                />
              </FormField>
              <FormField label="Sort Order">
                <Input
                  id="sortOrder"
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
            <button type="submit" className="btn-primary">Add Floor</button>
          </FormActions>
        </form>
      </Modal>

      {/* Owners Management Modal */}
      <Modal isOpen={showOwnersModal} onClose={() => setShowOwnersModal(false)} title="Property Owners" size="lg">
        <div className="space-y-6">
          <div className="space-y-2 max-h-56 overflow-y-auto">
            {owners.map((owner) => (
              <div key={owner.id} className="flex items-center justify-between gap-3 p-3 rounded-lg bg-ink-50 dark:bg-ink-950/40 border border-ink-200 dark:border-ink-800">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-ink-900 dark:text-white">{owner.name}</p>
                  <p className="truncate text-xs text-ink-500 dark:text-ink-400">{owner.phone}{owner.email ? ` · ${owner.email}` : ''}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingOwner(owner);
                    setOwnerForm({
                      name: owner.name,
                      phone: owner.phone,
                      email: owner.email || '',
                      notes: owner.notes || '',
                    });
                  }}
                  className="btn-secondary btn-sm flex-shrink-0"
                >
                  Edit
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleOwnerSubmit} className="space-y-3 border-t border-ink-200 dark:border-ink-800 pt-4">
            <h4 className="font-medium text-ink-900 dark:text-white">
              {editingOwner ? `Edit Owner: ${editingOwner.name}` : 'Add New Owner'}
            </h4>
            <FormGrid columns={2}>
              <FormField label="Name" required>
                <Input
                  id="ownerName"
                  type="text"
                  value={ownerForm.name}
                  onChange={(e: Event) => setOwnerForm({ ...ownerForm, name: (e.currentTarget as HTMLInputElement).value })}
                  placeholder="Md. Rahman"
                  required
                />
              </FormField>
              <FormField label="Phone" required hint="Bangladesh format: +8801XXXXXXXXX or 01XXXXXXXXX">
                <Input
                  id="ownerPhone"
                  type="tel"
                  value={ownerForm.phone}
                  onChange={(e: Event) => setOwnerForm({ ...ownerForm, phone: (e.currentTarget as HTMLInputElement).value })}
                  placeholder="+8801712345678"
                  required
                />
              </FormField>
            </FormGrid>
            <FormGrid columns={2}>
              <FormField label="Email">
                <Input
                  id="ownerEmail"
                  type="email"
                  value={ownerForm.email}
                  onChange={(e: Event) => setOwnerForm({ ...ownerForm, email: (e.currentTarget as HTMLInputElement).value })}
                  placeholder="owner@example.com"
                />
              </FormField>
              <FormField label="Notes">
                <Input
                  id="ownerNotes"
                  type="text"
                  value={ownerForm.notes}
                  onChange={(e: Event) => setOwnerForm({ ...ownerForm, notes: (e.currentTarget as HTMLInputElement).value })}
                />
              </FormField>
            </FormGrid>
            <FormActions>
              {editingOwner && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingOwner(null);
                    setOwnerForm({ name: '', phone: '', email: '', notes: '' });
                  }}
                  className="btn-secondary"
                >
                  Reset
                </button>
              )}
              <button type="submit" className="btn-primary">{editingOwner ? 'Update Owner' : 'Add Owner'}</button>
            </FormActions>
          </form>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={!!showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(null)}
        onConfirm={() => handleDelete(showDeleteConfirm!)}
        title="Delete Property"
        message="Are you sure you want to delete this property? This action cannot be undone."
        confirmText="Delete"
        confirmClass="btn-danger"
      />

      <ConfirmDialog
        isOpen={!!showDeleteBuildingConfirm}
        onClose={() => setShowDeleteBuildingConfirm(null)}
        onConfirm={() => handleDeleteBuilding(showDeleteBuildingConfirm!)}
        title="Delete Building"
        message="Are you sure you want to delete this building? Buildings with floors cannot be deleted."
        confirmText="Delete"
        confirmClass="btn-danger"
      />
    </div>
  );
}

function getTypeBadge(type: string) {
  switch (type) {
    case 'residential': return 'badge-info';
    case 'commercial': return 'badge-warning';
    case 'mixed': return 'badge-gray';
    default: return 'badge-gray';
  }
}

function getStatusBadge(status: string) {
  switch (status) {
    case 'active': return 'badge-success';
    case 'inactive': return 'badge-gray';
    case 'under_construction': return 'badge-warning';
    default: return 'badge-gray';
  }
}

function PlusIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>;
}

function UsersIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>;
}

function BuildingIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>;
}

function EditIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>;
}

function TrashIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>;
}
