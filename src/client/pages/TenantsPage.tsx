import { useState, useEffect } from 'preact/hooks';
import { tenantApi } from '../utils/api';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { showToast } from '../components/Toaster';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface Tenant {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  id_reference: string | null;
  emergency_contact: string | null;
  status: string;
  created_at: string;
}

export function TenantsPage() {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ status: '', search: '' });
  const [showModal, setShowModal] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);
  const [showStatusConfirm, setShowStatusConfirm] = useState<Tenant | null>(null);
  const [tenantForm, setTenantForm] = useState({
    name: '',
    phone: '',
    email: '',
    idReference: '',
    emergencyContact: '',
    status: 'active',
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await tenantApi.list(filters);
      if (res.success) setTenants(res.data.tenants);
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to load tenants', message: error.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filters.status, filters.search]);

  const openCreateModal = () => {
    setEditingTenant(null);
    setTenantForm({ name: '', phone: '', email: '', idReference: '', emergencyContact: '', status: 'active' });
    setShowModal(true);
  };

  const openEditModal = (tenant: Tenant) => {
    setEditingTenant(tenant);
    setTenantForm({
      name: tenant.name,
      phone: tenant.phone,
      email: tenant.email || '',
      idReference: tenant.id_reference || '',
      emergencyContact: tenant.emergency_contact || '',
      status: tenant.status,
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    try {
      if (editingTenant) {
        const res = await tenantApi.update(editingTenant.id, tenantForm);
        if (res.success) {
          showToast({ type: 'success', title: 'Tenant updated' });
          loadData();
        }
      } else {
        const res = await tenantApi.create(tenantForm);
        if (res.success) {
          showToast({ type: 'success', title: 'Tenant created' });
          loadData();
        }
      }
      setShowModal(false);
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to save', message: error.message });
    }
  };

  const handleToggleStatus = async (tenant: Tenant) => {
    const nextStatus = tenant.status === 'active' ? 'inactive' : 'active';
    try {
      const res = await tenantApi.update(tenant.id, { status: nextStatus });
      if (res.success) {
        showToast({
          type: 'success',
          title: nextStatus === 'inactive' ? 'Tenant marked inactive' : 'Tenant reactivated',
          message: 'Historical records and past invoices remain preserved.',
        });
        loadData();
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to update status', message: error.message });
    }
    setShowStatusConfirm(null);
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div className="page-header flex flex-col sm:flex-row sm:items-center gap-4">
        <h1 className="page-title">Tenants</h1>
        <button onClick={openCreateModal} className="btn-primary">
          <PlusIcon className="w-5 h-5 mr-2" /> Add Tenant
        </button>
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="form-group">
            <label htmlFor="status" className="label">Status</label>
            <select id="status" className="input" value={filters.status} onChange={(e: Event) => setFilters({ ...filters, status: (e.currentTarget as HTMLSelectElement).value })}>
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="moved_out">Moved Out</option>
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="search" className="label">Search</label>
            <input id="search" type="text" className="input" placeholder="Search by name, phone, email..." value={filters.search} onChange={(e: Event) => setFilters({ ...filters, search: (e.currentTarget as HTMLInputElement).value })} />
          </div>
        </div>
      </div>

      {/* Tenants Table */}
      <div className="card">
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Phone</th>
                <th>Email</th>
                <th>ID Reference</th>
                <th>Status</th>
                <th className="w-24">Actions</th>
              </tr>
            </thead>
            <tbody>
              {tenants.map((tenant) => (
                <tr key={tenant.id}>
                  <td className="font-medium">{tenant.name}</td>
                  <td>{tenant.phone}</td>
                  <td>{tenant.email || '-'}</td>
                  <td>{tenant.id_reference || '-'}</td>
                  <td><span className={`badge ${getStatusBadge(tenant.status)}`}>{tenant.status}</span></td>
                  <td>
                    <div className="flex items-center gap-1">
                      <button onClick={() => openEditModal(tenant)} className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Edit">
                        <EditIcon className="w-4 h-4 text-gray-400" />
                      </button>
                      <button type="button" onClick={() => setShowStatusConfirm(tenant)} className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-xs font-medium text-gray-500 hover:text-primary-600" aria-label={tenant.status === 'active' ? 'Mark Inactive' : 'Activate'} title={tenant.status === 'active' ? 'Mark Inactive' : 'Activate'}>
                        {tenant.status === 'active' ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {tenants.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-gray-500 dark:text-gray-400">
                    No tenants found. Click "Add Tenant" to create one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tenant Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editingTenant ? 'Edit Tenant' : 'Add Tenant'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="form-group">
            <label htmlFor="name" className="label">Full Name *</label>
            <input id="name" type="text" className="input" value={tenantForm.name} onChange={(e: Event) => setTenantForm({ ...tenantForm, name: (e.currentTarget as HTMLInputElement).value })} placeholder="Ahmed Ali" required />
          </div>
          <div className="form-group">
            <label htmlFor="phone" className="label">Phone *</label>
            <input id="phone" type="tel" className="input" value={tenantForm.phone} onChange={(e: Event) => setTenantForm({ ...tenantForm, phone: (e.currentTarget as HTMLInputElement).value })} placeholder="+8801712345678" required />
          </div>
          <div className="form-group">
            <label htmlFor="email" className="label">Email</label>
            <input id="email" type="email" className="input" value={tenantForm.email} onChange={(e: Event) => setTenantForm({ ...tenantForm, email: (e.currentTarget as HTMLInputElement).value })} placeholder="ahmed@example.com" />
          </div>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="idReference" className="label">ID Reference</label>
              <input id="idReference" type="text" className="input" value={tenantForm.idReference} onChange={(e: Event) => setTenantForm({ ...tenantForm, idReference: (e.currentTarget as HTMLInputElement).value })} placeholder="NID/Passport number" />
            </div>
            <div className="form-group">
              <label htmlFor="emergencyContact" className="label">Emergency Contact</label>
              <input id="emergencyContact" type="text" className="input" value={tenantForm.emergencyContact} onChange={(e: Event) => setTenantForm({ ...tenantForm, emergencyContact: (e.currentTarget as HTMLInputElement).value })} placeholder="Name - Phone" />
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="status" className="label">Status</label>
            <select id="status" className="input" value={tenantForm.status} onChange={(e: Event) => setTenantForm({ ...tenantForm, status: (e.currentTarget as HTMLSelectElement).value })}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="moved_out">Moved Out</option>
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">{editingTenant ? 'Update' : 'Create'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!showStatusConfirm}
        onClose={() => setShowStatusConfirm(null)}
        onConfirm={() => handleToggleStatus(showStatusConfirm!)}
        title={showStatusConfirm?.status === 'active' ? 'Mark Tenant Inactive' : 'Reactivate Tenant'}
        message={
          showStatusConfirm?.status === 'active'
            ? `Mark ${showStatusConfirm?.name} as inactive? Past rental agreements, invoices, and payment history will be preserved.`
            : `Reactivate ${showStatusConfirm?.name} as an active tenant?`
        }
        confirmText={showStatusConfirm?.status === 'active' ? 'Mark Inactive' : 'Activate'}
        confirmClass={showStatusConfirm?.status === 'active' ? 'btn-danger' : 'btn-primary'}
      />
    </div>
  );
}

function getStatusBadge(status: string) {
  switch (status) {
    case 'active': return 'badge-success';
    case 'inactive': return 'badge-gray';
    case 'moved_out': return 'badge-warning';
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