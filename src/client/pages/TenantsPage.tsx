import { useState } from 'preact/hooks';
import { tenantApi } from '../utils/api';
import { showToast } from '../components/Toaster';
import { Modal, FormField, FormGrid, FormSection, FormActions, Input, Select } from '../components/Modal';
import { InlineActionRow } from '../components/InlineActionRow';
import { EmptyState, EmptyIllustrations } from '../components/EmptyState';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MobileCardList } from '../components/MobileCardList';
import { DataSectionLoading, InlineRefreshing } from '../components/InlineLoading';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useInlineQuery } from '../hooks/useInlineQuery';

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
  const [statusFilter, setStatusFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 300);

  const tenantsQuery = useInlineQuery(
    async () => {
      const res = await tenantApi.list({ status: statusFilter || undefined, search: debouncedSearch || undefined });
      return res.success ? (res.data.tenants as Tenant[]) : [];
    },
    [statusFilter, debouncedSearch],
    {
      initialData: [] as Tenant[],
      onError: (error: any) => {
        showToast({ type: 'error', title: 'Failed to load tenants', message: error.message });
      },
    }
  );
  const { data: tenants, initialLoading, refreshing, reload } = tenantsQuery;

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
          reload();
        }
      } else {
        const res = await tenantApi.create(tenantForm);
        if (res.success) {
          showToast({ type: 'success', title: 'Tenant created' });
          reload();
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
        reload();
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to update status', message: error.message });
    }
    setShowStatusConfirm(null);
  };

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">Tenants</h1>
          <p className="page-subtitle">Contact details and account status for everyone renting from you.</p>
        </div>
        <button onClick={openCreateModal} className="btn-primary">
          <PlusIcon /> Add tenant
        </button>
      </div>

      {/* Filters */}
      <div className="toolbar">
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-[minmax(180px,240px)_1fr]">
          <div className="form-group min-w-0">
            <label htmlFor="status" className="label">Status</label>
            <select id="status" className="input" value={statusFilter} onChange={(e: Event) => setStatusFilter((e.currentTarget as HTMLSelectElement).value)}>
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="moved_out">Moved out</option>
            </select>
          </div>
          <div className="form-group min-w-0">
            <label htmlFor="search" className="label">Search</label>
            <input id="search" type="search" className="input" placeholder="Name, phone or email" value={searchInput} onInput={(e: Event) => setSearchInput((e.currentTarget as HTMLInputElement).value)} />
          </div>
        </div>
        <div className="flex flex-shrink-0 items-center justify-end gap-2 whitespace-nowrap pb-1.5 pl-1 text-[12px] text-ink-500 dark:text-ink-400">
          {refreshing ? <InlineRefreshing /> : initialLoading ? 'Loading…' : `${tenants.length} tenant${tenants.length === 1 ? '' : 's'}`}
        </div>
      </div>

      {/* Tenants Table */}
      <div className="card hidden lg:block">
        <div className="table-container">
          {initialLoading || (refreshing && tenants.length === 0) ? (
            <DataSectionLoading variant="table" columns={6} />
          ) : (
            <table className={`table transition-opacity ${refreshing ? 'opacity-60' : ''}`} aria-busy={refreshing || undefined}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Email</th>
                  <th>ID reference</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {tenants.map((tenant) => (
                  <InlineActionRow
                    key={tenant.id}
                    rowId={tenant.id}
                    primaryAction={
                      tenant.status === 'active' ? {
                        label: 'Deactivate',
                        icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>`,
                        onClick: () => setShowStatusConfirm(tenant),
                        className: 'border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300 dark:hover:bg-amber-500/20',
                      } : {
                        label: 'Activate',
                        icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>`,
                        onClick: () => setShowStatusConfirm(tenant),
                        className: 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20',
                      }
                    }
                    secondaryActions={[
                      {
                        label: 'View Profile',
                        icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>`,
                        onClick: () => window.location.href = `/tenants/${tenant.id}`,
                      },
                      {
                        label: 'Edit',
                        icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>`,
                        onClick: () => openEditModal(tenant),
                      },
                      {
                        label: 'View Invoices',
                        icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>`,
                        onClick: () => window.location.href = `/invoices?tenant=${tenant.id}`,
                      },
                      {
                        label: 'Create Agreement',
                        icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>`,
                        onClick: () => window.location.href = `/agreements?tenant=${tenant.id}`,
                      },
                    ]}
                  >
                    <td className="cell-primary">{tenant.name}</td>
                    <td className="money whitespace-nowrap text-[12.5px]">{tenant.phone}</td>
                    <td className="text-[12.5px] text-ink-500 dark:text-ink-400">{tenant.email || '—'}</td>
                    <td className="cell-mono">{tenant.id_reference || '—'}</td>
                    <td><span className={`badge ${getStatusBadge(tenant.status)}`}>{tenant.status}</span></td>
                  </InlineActionRow>
                ))}
                {tenants.length === 0 && !initialLoading && !refreshing && (
                  <tr>
                    <td colSpan={6} className="py-12">
                      <EmptyState
                        illustration={EmptyIllustrations.Tenants}
                        title="No tenants found"
                        description="Add your first tenant to start managing rental agreements."
                        primaryAction={{ label: 'Add Tenant', onClick: () => setShowModal(true) }}
                        secondaryAction={{ label: 'View Agreements', onClick: () => window.location.href = '/agreements' }}
                      />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Mobile Card List */}
      <MobileCardList
        items={tenants}
        renderCard={(tenant) => (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-medium">{tenant.name}</p>
              <span className={`badge ${getStatusBadge(tenant.status)}`}>{tenant.status}</span>
            </div>
            <p className="text-[12.5px] text-ink-500 dark:text-ink-400">{tenant.phone}</p>
            {tenant.email && <p className="text-[12.5px] text-ink-500 dark:text-ink-400">{tenant.email}</p>}
            {tenant.id_reference && <p className="cell-mono">ID: {tenant.id_reference}</p>}
          </div>
        )}
        secondaryActions={(tenant) => [
          {
            label: 'View Profile',
            icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>`,
            onClick: () => window.location.href = `/tenants/${tenant.id}`,
          },
          {
            label: 'Edit',
            icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>`,
            onClick: () => openEditModal(tenant),
          },
          {
            label: 'View Invoices',
            icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>`,
            onClick: () => window.location.href = `/invoices?tenant=${tenant.id}`,
          },
          {
            label: 'Create Agreement',
            icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>`,
            onClick: () => window.location.href = `/agreements?tenant=${tenant.id}`,
          },
          {
            label: tenant.status === 'active' ? 'Deactivate' : 'Activate',
            icon: tenant.status === 'active'
              ? `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>`
              : `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>`,
            onClick: () => setShowStatusConfirm(tenant),
            danger: tenant.status === 'active',
          },
        ]}
        emptyState={
          <EmptyState
            illustration={EmptyIllustrations.Tenants}
            title="No tenants found"
            description="Add your first tenant to start managing rental agreements."
            primaryAction={{ label: 'Add Tenant', onClick: () => setShowModal(true) }}
            secondaryAction={{ label: 'View Agreements', onClick: () => window.location.href = '/agreements' }}
          />
        }
        loading={initialLoading}
        refreshing={refreshing}
        getKey={(tenant) => tenant.id}
      />

      {/* Tenant Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editingTenant ? 'Edit Tenant' : 'Add Tenant'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormSection title="Personal Information">
            <FormGrid columns={2}>
              <FormField label="Full Name" required>
                <Input
                  id="name"
                  type="text"
                  value={tenantForm.name}
                  onChange={(e: Event) => setTenantForm({ ...tenantForm, name: (e.currentTarget as HTMLInputElement).value })}
                  placeholder="Ahmed Ali"
                  required
                />
              </FormField>
              <FormField label="Phone" required hint="Bangladesh format: +8801XXXXXXXXX or 01XXXXXXXXX">
                <Input
                  id="phone"
                  type="tel"
                  value={tenantForm.phone}
                  onChange={(e: Event) => setTenantForm({ ...tenantForm, phone: (e.currentTarget as HTMLInputElement).value })}
                  placeholder="+8801712345678"
                  required
                />
              </FormField>
            </FormGrid>
            <FormField label="Email">
              <Input
                id="email"
                type="email"
                value={tenantForm.email}
                onChange={(e: Event) => setTenantForm({ ...tenantForm, email: (e.currentTarget as HTMLInputElement).value })}
                placeholder="ahmed@example.com"
              />
            </FormField>
          </FormSection>

          <FormSection title="Additional Details">
            <FormGrid columns={2}>
              <FormField label="ID Reference" hint="NID/Passport number">
                <Input
                  id="idReference"
                  type="text"
                  value={tenantForm.idReference}
                  onChange={(e: Event) => setTenantForm({ ...tenantForm, idReference: (e.currentTarget as HTMLInputElement).value })}
                  placeholder="NID/Passport number"
                />
              </FormField>
              <FormField label="Emergency Contact" hint="Name - Phone">
                <Input
                  id="emergencyContact"
                  type="text"
                  value={tenantForm.emergencyContact}
                  onChange={(e: Event) => setTenantForm({ ...tenantForm, emergencyContact: (e.currentTarget as HTMLInputElement).value })}
                  placeholder="Name - Phone"
                />
              </FormField>
            </FormGrid>
          </FormSection>

          <FormSection title="Status">
            <FormField label="Status">
              <Select
                id="status"
                value={tenantForm.status}
                onChange={(e: Event) => setTenantForm({ ...tenantForm, status: (e.currentTarget as HTMLSelectElement).value })}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="moved_out">Moved Out</option>
              </Select>
            </FormField>
          </FormSection>

          <FormActions>
            <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">{editingTenant ? 'Update' : 'Create'}</button>
          </FormActions>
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