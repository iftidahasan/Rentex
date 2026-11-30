import { useState, useEffect } from 'preact/hooks';
import { agreementApi, unitApi, tenantApi } from '../utils/api';
import { formatCurrency, formatDate, getCurrentDateInDhaka, takaInputToPaisa } from '../../shared/utils';
import { showToast } from '../components/Toaster';
import { PageSkeleton } from '../components/LoadingSpinner';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface Agreement {
  id: string;
  unit_id: string;
  tenant_id: string;
  start_date: string;
  end_date: string | null;
  monthly_rent_paisa: number;
  security_deposit_paisa: number;
  rent_due_day: number;
  billing_day: number;
  status: string;
  unit_number: string;
  unit_rent: number;
  tenant_name: string;
  tenant_phone: string;
  building_name: string;
  property_name: string;
}

interface VacantUnit {
  id: string;
  unit_number: string;
  monthly_rent_paisa: number;
  security_deposit_paisa: number;
  floor_label: string;
  building_name: string;
  property_name: string;
}

interface TenantOption {
  id: string;
  name: string;
  phone: string;
}

export function AgreementsPage() {
  const [agreements, setAgreements] = useState<Agreement[]>([]);
  const [vacantUnits, setVacantUnits] = useState<VacantUnit[]>([]);
  const [tenants, setTenants] = useState<TenantOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ status: '', unitId: '', tenantId: '' });
  const [showModal, setShowModal] = useState(false);
  const [editingAgreement, setEditingAgreement] = useState<Agreement | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [agreementForm, setAgreementForm] = useState({
    unitId: '',
    tenantId: '',
    startDate: '',
    endDate: '',
    monthlyRentPaisa: 0,
    securityDepositPaisa: 0,
    rentDueDay: 5,
    billingDay: 1,
    terms: '',
    notes: '',
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [agreementsRes, unitsRes, tenantsRes] = await Promise.all([
        agreementApi.list(filters),
        unitApi.getVacant(),
        tenantApi.list({ status: 'active' }),
      ]);
      if (agreementsRes.success) setAgreements(agreementsRes.data.agreements);
      if (unitsRes.success) setVacantUnits(unitsRes.data.units);
      if (tenantsRes.success) setTenants(tenantsRes.data.tenants);
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to load data', message: error.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filters.status, filters.unitId, filters.tenantId]);

  const openCreateModal = () => {
    setEditingAgreement(null);
    const today = getCurrentDateInDhaka();
    setAgreementForm({
      unitId: vacantUnits[0]?.id || '',
      tenantId: tenants[0]?.id || '',
      startDate: today,
      endDate: '',
      monthlyRentPaisa: vacantUnits[0]?.monthly_rent_paisa || 0,
      securityDepositPaisa: vacantUnits[0]?.security_deposit_paisa || 0,
      rentDueDay: 5,
      billingDay: 1,
      terms: '',
      notes: '',
    });
    setShowModal(true);
  };

  const openEditModal = (agreement: Agreement) => {
    setEditingAgreement(agreement);
    setAgreementForm({
      unitId: agreement.unit_id,
      tenantId: agreement.tenant_id,
      startDate: agreement.start_date,
      endDate: agreement.end_date || '',
      monthlyRentPaisa: agreement.monthly_rent_paisa,
      securityDepositPaisa: agreement.security_deposit_paisa,
      rentDueDay: agreement.rent_due_day,
      billingDay: agreement.billing_day,
      terms: '',
      notes: '',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    try {
      const data = {
        unitId: agreementForm.unitId,
        tenantId: agreementForm.tenantId,
        startDate: agreementForm.startDate,
        endDate: agreementForm.endDate || undefined,
        monthlyRentPaisa: agreementForm.monthlyRentPaisa,
        securityDepositPaisa: agreementForm.securityDepositPaisa,
        rentDueDay: agreementForm.rentDueDay,
        billingDay: agreementForm.billingDay,
        terms: agreementForm.terms,
        notes: agreementForm.notes,
      };
      if (editingAgreement) {
        const res = await agreementApi.update(editingAgreement.id, data);
        if (res.success) {
          showToast({ type: 'success', title: 'Agreement updated' });
          loadData();
        }
      } else {
        const res = await agreementApi.create(data);
        if (res.success) {
          showToast({ type: 'success', title: 'Agreement created' });
          loadData();
        }
      }
      setShowModal(false);
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to save', message: error.message });
    }
  };

  const handleDelete = async (agreementId: string) => {
    try {
      // Terminate agreement instead of delete
      const res = await agreementApi.update(agreementId, { status: 'terminated' });
      if (res.success) {
        showToast({ type: 'success', title: 'Agreement terminated' });
        loadData();
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to terminate', message: error.message });
    }
    setShowDeleteConfirm(null);
  };

  if (loading) return <PageSkeleton variant="agreements" />;

  return (
    <div className="space-y-6">
      <div className="page-header flex flex-col sm:flex-row sm:items-center gap-4">
        <h1 className="page-title">Rental Agreements</h1>
        <button onClick={openCreateModal} className="btn-primary" disabled={vacantUnits.length === 0 || tenants.length === 0}>
          <PlusIcon className="w-5 h-5 mr-2" /> Create Agreement
        </button>
      </div>

      {(vacantUnits.length === 0 || tenants.length === 0) && (
        <div className="card p-6 bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800">
          <div className="flex items-start gap-3">
            <ExclamationIcon className="w-5 h-5 text-yellow-600 dark:text-yellow-400 mt-0.5" />
            <div>
              <p className="font-medium text-yellow-800 dark:text-yellow-300">Cannot create agreement</p>
              <p className="text-sm text-yellow-700 dark:text-yellow-400 mt-1">
                {vacantUnits.length === 0 && 'No vacant units available. '}
                {tenants.length === 0 && 'No active tenants available. '}
                Please create units and tenants first.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="form-group">
            <label htmlFor="status" className="label">Status</label>
            <select id="status" className="input" value={filters.status} onChange={(e: Event) => setFilters({ ...filters, status: (e.currentTarget as HTMLSelectElement).value })}>
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="expired">Expired</option>
              <option value="terminated">Terminated</option>
              <option value="pending">Pending</option>
            </select>
          </div>
        </div>
      </div>

      {/* Agreements Table */}
      <div className="card">
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Unit</th>
                <th>Tenant</th>
                <th>Property / Building</th>
                <th>Start Date</th>
                <th>End Date</th>
                <th>Monthly Rent</th>
                <th>Due Day</th>
                <th>Status</th>
                <th className="w-24">Actions</th>
              </tr>
            </thead>
            <tbody>
              {agreements.map((agreement) => (
                <tr key={agreement.id}>
                  <td className="font-medium">{agreement.unit_number}</td>
                  <td>
                    <div>{agreement.tenant_name}</div>
                    <div className="text-sm text-gray-500 dark:text-gray-400">{agreement.tenant_phone}</div>
                  </td>
                  <td>
                    <div>{agreement.property_name}</div>
                    <div className="text-sm text-gray-500 dark:text-gray-400">{agreement.building_name}</div>
                  </td>
                  <td>{formatDate(agreement.start_date)}</td>
                  <td>{agreement.end_date ? formatDate(agreement.end_date) : '-'}</td>
                  <td>{formatCurrency(agreement.monthly_rent_paisa)}</td>
                  <td>{agreement.rent_due_day}</td>
                  <td><span className={`badge ${getStatusBadge(agreement.status)}`}>{agreement.status}</span></td>
                  <td>
                    <div className="flex items-center gap-1">
                      <button onClick={() => openEditModal(agreement)} className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Edit">
                        <EditIcon className="w-4 h-4 text-gray-400" />
                      </button>
                      {agreement.status === 'active' && (
                        <button onClick={() => setShowDeleteConfirm(agreement.id)} className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Terminate">
                          <XIcon className="w-4 h-4 text-gray-400" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {agreements.length === 0 && (
                <tr>
                  <td colSpan={9} className="text-center py-12 text-gray-500 dark:text-gray-400">
                    No agreements found. Click "Create Agreement" to create one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Agreement Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editingAgreement ? 'Edit Agreement' : 'Create Agreement'} size="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="unitId" className="label">Unit *</label>
              <select id="unitId" className="input" value={agreementForm.unitId} onChange={(e: Event) => {
                const value = (e.currentTarget as HTMLSelectElement).value;
                const unit = vacantUnits.find(u => u.id === value);
                setAgreementForm(prev => ({
                  ...prev,
                  unitId: value,
                  ...(unit ? { monthlyRentPaisa: unit.monthly_rent_paisa, securityDepositPaisa: unit.security_deposit_paisa } : {}),
                }));
              }} required>
                {vacantUnits.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.property_name} - {unit.building_name} - {unit.floor_label} - {unit.unit_number} ({formatCurrency(unit.monthly_rent_paisa)}/mo)
                  </option>
                ))}
                {editingAgreement && !vacantUnits.some(u => u.id === editingAgreement.unit_id) && (
                  <option value={editingAgreement.unit_id}>{editingAgreement.unit_number} (current)</option>
                )}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="tenantId" className="label">Tenant *</label>
              <select id="tenantId" className="input" value={agreementForm.tenantId} onChange={(e: Event) => setAgreementForm({ ...agreementForm, tenantId: (e.currentTarget as HTMLSelectElement).value })} required>
                {tenants.map((tenant) => (
                  <option key={tenant.id} value={tenant.id}>{tenant.name} - {tenant.phone}</option>
                ))}
                {editingAgreement && !tenants.some(t => t.id === editingAgreement.tenant_id) && (
                  <option value={editingAgreement.tenant_id}>{editingAgreement.tenant_name} (current)</option>
                )}
              </select>
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="startDate" className="label">Start Date *</label>
              <input id="startDate" type="date" className="input" value={agreementForm.startDate} onChange={(e: Event) => setAgreementForm({ ...agreementForm, startDate: (e.currentTarget as HTMLInputElement).value })} required />
            </div>
            <div className="form-group">
              <label htmlFor="endDate" className="label">End Date (optional)</label>
              <input id="endDate" type="date" className="input" value={agreementForm.endDate} onChange={(e: Event) => setAgreementForm({ ...agreementForm, endDate: (e.currentTarget as HTMLInputElement).value })} />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="monthlyRentPaisa" className="label">Monthly Rent (৳) *</label>
              <input id="monthlyRentPaisa" type="number" className="input" value={agreementForm.monthlyRentPaisa / 100} onChange={(e: Event) => setAgreementForm({ ...agreementForm, monthlyRentPaisa: takaInputToPaisa((e.currentTarget as HTMLInputElement).value) })} placeholder="25000" required min="0" step="1" />
            </div>
            <div className="form-group">
              <label htmlFor="securityDepositPaisa" className="label">Security Deposit (৳)</label>
              <input id="securityDepositPaisa" type="number" className="input" value={agreementForm.securityDepositPaisa / 100} onChange={(e: Event) => setAgreementForm({ ...agreementForm, securityDepositPaisa: takaInputToPaisa((e.currentTarget as HTMLInputElement).value) })} placeholder="50000" min="0" step="1" />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="rentDueDay" className="label">Rent Due Day *</label>
              <input id="rentDueDay" type="number" className="input" value={agreementForm.rentDueDay} onChange={(e: Event) => setAgreementForm({ ...agreementForm, rentDueDay: parseInt((e.currentTarget as HTMLInputElement).value, 10) || 1 })} min="1" max="31" required />
            </div>
            <div className="form-group">
              <label htmlFor="billingDay" className="label">Billing Day *</label>
              <input id="billingDay" type="number" className="input" value={agreementForm.billingDay} onChange={(e: Event) => setAgreementForm({ ...agreementForm, billingDay: parseInt((e.currentTarget as HTMLInputElement).value, 10) || 1 })} min="1" max="31" required />
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="terms" className="label">Terms & Conditions</label>
            <textarea id="terms" className="input" rows={3} value={agreementForm.terms} onChange={(e: Event) => setAgreementForm({ ...agreementForm, terms: (e.currentTarget as HTMLTextAreaElement).value })} placeholder="Additional terms..." />
          </div>
          <div className="form-group">
            <label htmlFor="notes" className="label">Notes</label>
            <textarea id="notes" className="input" rows={2} value={agreementForm.notes} onChange={(e: Event) => setAgreementForm({ ...agreementForm, notes: (e.currentTarget as HTMLTextAreaElement).value })} placeholder="Internal notes..." />
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary" disabled={!editingAgreement && (vacantUnits.length === 0 || tenants.length === 0)}>{editingAgreement ? 'Update' : 'Create'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(null)}
        onConfirm={() => handleDelete(showDeleteConfirm!)}
        title="Terminate Agreement"
        message="Are you sure you want to terminate this agreement? The unit will become vacant."
        confirmText="Terminate"
        confirmClass="btn-danger"
      />
    </div>
  );
}

function getStatusBadge(status: string) {
  switch (status) {
    case 'active': return 'badge-success';
    case 'expired': return 'badge-warning';
    case 'terminated': return 'badge-danger';
    case 'pending': return 'badge-info';
    default: return 'badge-gray';
  }
}

// Icons
function PlusIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>;
}

function EditIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>;
}

function XIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>;
}

function ExclamationIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>;
}