import { useState, useEffect } from 'preact/hooks';
import { agreementApi, unitApi, tenantApi } from '../utils/api';
import { formatCurrency, formatDate, getCurrentDateInDhaka, takaInputToPaisa } from '../../shared/utils';
import { showToast } from '../components/Toaster';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MobileCardList } from '../components/MobileCardList';
import { DataSectionLoading, InlineRefreshing } from '../components/InlineLoading';
import { useInlineQuery } from '../hooks/useInlineQuery';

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
  const [vacantUnits, setVacantUnits] = useState<VacantUnit[]>([]);
  const [tenants, setTenants] = useState<TenantOption[]>([]);
  const [referenceLoading, setReferenceLoading] = useState(true);
  const [filters, setFilters] = useState({ status: '', unitId: '', tenantId: '' });

  const agreementsQuery = useInlineQuery(
    async () => {
      const res = await agreementApi.list(filters);
      return res.success ? (res.data.agreements as Agreement[]) : [];
    },
    [filters.status, filters.unitId, filters.tenantId],
    {
      initialData: [] as Agreement[],
      onError: (error: any) => {
        showToast({ type: 'error', title: 'Failed to load agreements', message: error.message });
      },
    }
  );
  const { data: agreements, initialLoading, refreshing, reload } = agreementsQuery;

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

  const loadReferenceData = async () => {
    try {
      const [unitsRes, tenantsRes] = await Promise.all([
        unitApi.getVacant(),
        tenantApi.list({ status: 'active' }),
      ]);
      if (unitsRes.success) setVacantUnits(unitsRes.data.units);
      if (tenantsRes.success) setTenants(tenantsRes.data.tenants);
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to load agreement options', message: error.message });
    } finally {
      setReferenceLoading(false);
    }
  };

  useEffect(() => {
    loadReferenceData();
  }, []);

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
          reload();
          loadReferenceData();
        }
      } else {
        const res = await agreementApi.create(data);
        if (res.success) {
          showToast({ type: 'success', title: 'Agreement created' });
          reload();
          loadReferenceData();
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
        reload();
        loadReferenceData();
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to terminate', message: error.message });
    }
    setShowDeleteConfirm(null);
  };

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">Rental agreements</h1>
          <p className="page-subtitle">Active tenancies, rent terms and billing schedules across your portfolio.</p>
        </div>
        <button onClick={openCreateModal} className="btn-primary" disabled={referenceLoading || vacantUnits.length === 0 || tenants.length === 0}>
          <PlusIcon /> Create agreement
        </button>
      </div>

      {!referenceLoading && (vacantUnits.length === 0 || tenants.length === 0) && (
        <div className="card border-amber-200 bg-amber-50/70 p-4 dark:border-amber-500/25 dark:bg-amber-500/10">
          <div className="flex items-start gap-3">
            <ExclamationIcon className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="text-[13px] font-semibold text-amber-900 dark:text-amber-200">Cannot create an agreement yet</p>
              <p className="mt-1 text-[12.5px] leading-5 text-amber-800 dark:text-amber-300/90">
                {vacantUnits.length === 0 && 'No vacant units available. '}
                {tenants.length === 0 && 'No active tenants available. '}
                Create units and tenants first, then link them with an agreement.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="toolbar">
        <div className="min-w-0 flex-1">
          <div className="form-group w-full sm:max-w-[260px]">
            <label htmlFor="status" className="label">Status</label>
            <select id="status" className="input" value={filters.status} onChange={(e: Event) => setFilters({ ...filters, status: (e.currentTarget as HTMLSelectElement).value })}>
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="expired">Expired</option>
              <option value="terminated">Terminated</option>
              <option value="pending">Pending</option>
            </select>
          </div>
        </div>
        <div className="flex flex-shrink-0 items-center justify-end gap-2 whitespace-nowrap pb-1.5 pl-1 text-[12px] text-ink-500 dark:text-ink-400">
          {refreshing ? <InlineRefreshing /> : initialLoading ? 'Loading…' : `${agreements.length} agreement${agreements.length === 1 ? '' : 's'}`}
        </div>
      </div>

      {/* Agreements Table */}
      <div className="card hidden lg:block">
        <div className="table-container">
          {initialLoading || (refreshing && agreements.length === 0) ? (
            <DataSectionLoading variant="table" columns={9} />
          ) : (
            <table className={`table transition-opacity ${refreshing ? 'opacity-60' : ''}`} aria-busy={refreshing || undefined}>
              <thead>
                <tr>
                  <th>Unit</th>
                  <th>Tenant</th>
                  <th>Property / building</th>
                  <th>Start date</th>
                  <th>End date</th>
                  <th className="text-right">Monthly rent</th>
                  <th>Due day</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {agreements.map((agreement) => (
                  <tr key={agreement.id}>
                    <td className="cell-primary whitespace-nowrap">{agreement.unit_number}</td>
                    <td>
                      <div className="cell-primary">{agreement.tenant_name}</div>
                      <div className="cell-muted">{agreement.tenant_phone}</div>
                    </td>
                    <td>
                      <div className="text-[13px]">{agreement.property_name}</div>
                      <div className="cell-muted">{agreement.building_name}</div>
                    </td>
                    <td className="whitespace-nowrap text-[12.5px] text-ink-500 dark:text-ink-400">{formatDate(agreement.start_date)}</td>
                    <td className="whitespace-nowrap text-[12.5px] text-ink-500 dark:text-ink-400">{agreement.end_date ? formatDate(agreement.end_date) : '—'}</td>
                    <td className="money whitespace-nowrap text-right">{formatCurrency(agreement.monthly_rent_paisa)}</td>
                    <td className="text-[12.5px] text-ink-500 dark:text-ink-400">{agreement.rent_due_day}</td>
                    <td><span className={`badge ${getStatusBadge(agreement.status)}`}>{agreement.status}</span></td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => openEditModal(agreement)} className="btn-icon h-8 w-8" aria-label="Edit agreement" title="Edit agreement">
                          <EditIcon />
                        </button>
                        {agreement.status === 'active' && (
                          <button onClick={() => setShowDeleteConfirm(agreement.id)} className="btn-icon h-8 w-8 text-red-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:border-red-500/30 dark:hover:bg-red-500/10" aria-label="Terminate agreement" title="Terminate agreement">
                            <XIcon />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {agreements.length === 0 && !initialLoading && !refreshing && (
                  <tr>
                    <td colSpan={9} className="py-12">
                      <div className="empty-state">
                        <div className="empty-state-icon">
                          <DocumentIcon />
                        </div>
                        <p className="empty-state-title">No agreements found</p>
                        <p className="empty-state-description">Link a tenant to a vacant unit to start billing rent.</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Mobile Agreement Cards */}
      <MobileCardList
        items={agreements}
        renderCard={(agreement) => (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <span className="cell-primary">{agreement.unit_number}</span>
              <span className={`badge ${getStatusBadge(agreement.status)}`}>{agreement.status}</span>
            </div>
            <div>
              <p className="font-medium">{agreement.tenant_name}</p>
              <p className="text-[12.5px] text-ink-500 dark:text-ink-400">{agreement.tenant_phone}</p>
            </div>
            <p className="text-[12.5px] text-ink-500 dark:text-ink-400">
              {agreement.property_name} · {agreement.building_name}
            </p>
            <div className="grid grid-cols-3 gap-2 border-t border-ink-100 pt-2.5 dark:border-ink-800">
              <div className="min-w-0">
                <span className="text-[11px] uppercase tracking-wide text-ink-400 dark:text-ink-500">Monthly rent</span>
                <div className="money whitespace-nowrap text-[12.5px]">{formatCurrency(agreement.monthly_rent_paisa)}</div>
              </div>
              <div className="min-w-0">
                <span className="text-[11px] uppercase tracking-wide text-ink-400 dark:text-ink-500">Due day</span>
                <div className="text-[12.5px] tabular-nums">{agreement.rent_due_day}</div>
              </div>
              <div className="min-w-0">
                <span className="text-[11px] uppercase tracking-wide text-ink-400 dark:text-ink-500">Start</span>
                <div className="text-[12.5px] tabular-nums">{formatDate(agreement.start_date)}</div>
              </div>
            </div>
          </div>
        )}
        secondaryActions={(agreement) => [
          {
            label: 'Edit agreement',
            icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>`,
            onClick: () => openEditModal(agreement),
          },
          ...(agreement.status === 'active' ? [{
            label: 'Terminate agreement',
            icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>`,
            onClick: () => setShowDeleteConfirm(agreement.id),
            danger: true,
          }] : []),
        ]}
        emptyState={
          <div className="empty-state">
            <div className="empty-state-icon">
              <DocumentIcon />
            </div>
            <p className="empty-state-title">No agreements found</p>
            <p className="empty-state-description">Link a tenant to a vacant unit to start billing rent.</p>
          </div>
        }
        loading={initialLoading}
        refreshing={refreshing}
        getKey={(agreement) => agreement.id}
      />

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
          <div className="form-actions">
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

function DocumentIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>;
}