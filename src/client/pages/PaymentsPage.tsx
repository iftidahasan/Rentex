import { useState, useEffect } from 'preact/hooks';
import { paymentApi, tenantApi, invoiceApi } from '../utils/api';
import {
  formatCurrency,
  formatDate,
  generateId,
  getCurrentDateInDhaka,
} from '../../shared/utils';
import { showToast } from '../components/Toaster';
import { Modal, FormField, FormGrid, FormSection, FormActions, Input, Select } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MobileCardList } from '../components/MobileCardList';
import { DataSectionLoading, InlineRefreshing } from '../components/InlineLoading';
import { InlinePagination } from '../components/InlinePagination';
import { useInlineQuery } from '../hooks/useInlineQuery';

interface Payment {
  id: string;
  tenant_id: string;
  invoice_id: string | null;
  amount_paisa: number;
  payment_method: string;
  transaction_reference: string | null;
  paid_at: string;
  status: string;
  tenant_name: string;
  billing_period_start: string | null;
  billing_period_end: string | null;
  recorded_by_name: string;
}

interface Tenant {
  id: string;
  name: string;
  phone: string;
}

interface Invoice {
  id: string;
  tenant_id: string;
  billing_period_start: string;
  billing_period_end: string;
  total_paisa: number;
  outstanding_paisa: number;
  tenant_name: string;
  unit_number: string;
}

interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

const PAGE_SIZE = 20;
const EMPTY_PAGINATION: Pagination = { page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 0 };

export function PaymentsPage() {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [referenceLoading, setReferenceLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ tenantId: '', invoiceId: '', status: '', startDate: '', endDate: '' });

  const paymentsQuery = useInlineQuery(
    async () => {
      const res = await paymentApi.list({ ...filters, page, pageSize: PAGE_SIZE });
      if (!res.success) {
        return { payments: [] as Payment[], pagination: { ...EMPTY_PAGINATION, page } };
      }
      return {
        payments: res.data.payments as Payment[],
        pagination: (res.data.pagination ?? { ...EMPTY_PAGINATION, page }) as Pagination,
      };
    },
    [filters.tenantId, filters.invoiceId, filters.status, filters.startDate, filters.endDate, page],
    {
      initialData: { payments: [] as Payment[], pagination: EMPTY_PAGINATION },
      onError: (error: any) => {
        showToast({ type: 'error', title: 'Failed to load payments', message: error.message });
      },
    }
  );
  const { data: paymentList, initialLoading, refreshing, reload } = paymentsQuery;
  const payments = paymentList.payments;
  const pagination = paymentList.pagination;

  const updateFilters = (patch: Partial<typeof filters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setPage(1);
  };

  // If reversing the last row shortens the result set, fall back to the last
  // valid page instead of showing an empty page.
  useEffect(() => {
    if (pagination.totalPages > 0 && page > pagination.totalPages) {
      setPage(pagination.totalPages);
    }
  }, [page, pagination.totalPages]);

  const loadReferenceData = async () => {
    try {
      const [tenantsRes, invoicesRes] = await Promise.all([
        tenantApi.list({ status: 'active' }),
        invoiceApi.list({ status: 'issued,partial,overdue', pageSize: 100 }),
      ]);
      if (tenantsRes.success) setTenants(tenantsRes.data.tenants);
      if (invoicesRes.success) {
        const unpaid = (invoicesRes.data.invoices as Invoice[]).filter((inv) => inv.outstanding_paisa > 0);
        setInvoices(unpaid);
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to load payment options', message: error.message });
    } finally {
      setReferenceLoading(false);
    }
  };

  useEffect(() => {
    loadReferenceData();
  }, []);

  const [showModal, setShowModal] = useState(false);
  const [showReverseConfirm, setShowReverseConfirm] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [paymentForm, setPaymentForm] = useState({
    tenantId: '',
    invoiceId: '',
    amountPaisa: 0,
    paymentMethod: 'cash',
    transactionReference: '',
    paidAt: getCurrentDateInDhaka(),
  });

  const openCreateModal = () => {
    const firstInv = invoices[0];
    setIdempotencyKey(generateId());
    setPaymentForm({
      tenantId: firstInv?.tenant_id || tenants[0]?.id || '',
      invoiceId: firstInv?.id || '',
      amountPaisa: firstInv?.outstanding_paisa || 0,
      paymentMethod: 'cash',
      transactionReference: '',
      paidAt: getCurrentDateInDhaka(),
    });
    setShowModal(true);
  };

  const handleInvoiceChange = (invoiceId: string) => {
    const selected = invoices.find((inv) => inv.id === invoiceId);
    setPaymentForm((prev) => ({
      ...prev,
      invoiceId,
      tenantId: selected ? selected.tenant_id : prev.tenantId,
      amountPaisa: selected ? selected.outstanding_paisa : prev.amountPaisa,
    }));
  };

  const handleTenantChange = (tenantId: string) => {
    const matchingInvoice = invoices.find((inv) => inv.tenant_id === tenantId);
    setPaymentForm((prev) => ({
      ...prev,
      tenantId,
      invoiceId: matchingInvoice?.id || '',
      amountPaisa: matchingInvoice?.outstanding_paisa || 0,
    }));
  };

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    if (!paymentForm.invoiceId) {
      showToast({ type: 'warning', title: 'Select an invoice', message: 'Every payment must be applied to an unpaid invoice.' });
      return;
    }
    try {
      setSubmitting(true);
      const data = {
        tenantId: paymentForm.tenantId,
        invoiceId: paymentForm.invoiceId,
        amountPaisa: paymentForm.amountPaisa,
        paymentMethod: paymentForm.paymentMethod,
        transactionReference: paymentForm.transactionReference || undefined,
        paidAt: paymentForm.paidAt,
        idempotencyKey,
      };
      const res = await paymentApi.create(data);
      if (res.success) {
        showToast({
          type: 'success',
          title: res.data?.deduplicated ? 'Payment already recorded' : 'Payment recorded',
          message: res.data?.invoiceStatus ? `Invoice is now ${res.data.invoiceStatus}` : undefined,
        });
        reload();
        loadReferenceData();
        setShowModal(false);
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to record payment', message: error.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReverse = async (paymentId: string) => {
    try {
      const res = await paymentApi.reverse(paymentId);
      if (res.success) {
        showToast({ type: 'success', title: 'Payment reversed' });
        reload();
        loadReferenceData();
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to reverse', message: error.message });
    }
    setShowReverseConfirm(null);
  };

  const tenantInvoices = paymentForm.tenantId
    ? invoices.filter((inv) => inv.tenant_id === paymentForm.tenantId)
    : invoices;

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">Payments</h1>
          <p className="page-subtitle">Every collection recorded against rent invoices, with a full reversal trail.</p>
        </div>
        <button type="button" onClick={openCreateModal} className="btn-primary" disabled={referenceLoading}>
          <PlusIcon /> Record payment
        </button>
      </div>

      {/* Filters */}
      <div className="toolbar">
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="form-group mb-0 min-w-0">
            <label htmlFor="filterTenantId" className="label">Tenant</label>
            <select id="filterTenantId" className="input" value={filters.tenantId} onChange={(e: Event) => updateFilters({ tenantId: (e.currentTarget as HTMLSelectElement).value })}>
              <option value="">All tenants</option>
              {tenants.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div className="form-group mb-0 min-w-0">
            <label htmlFor="filterStatus" className="label">Status</label>
            <select id="filterStatus" className="input" value={filters.status} onChange={(e: Event) => updateFilters({ status: (e.currentTarget as HTMLSelectElement).value })}>
              <option value="">All statuses</option>
              <option value="posted">Posted</option>
              <option value="reversed">Reversed</option>
            </select>
          </div>
          <div className="form-group mb-0 min-w-0">
            <label htmlFor="filterStartDate" className="label">From</label>
            <input id="filterStartDate" type="date" className="input" value={filters.startDate} onChange={(e: Event) => updateFilters({ startDate: (e.currentTarget as HTMLInputElement).value })} />
          </div>
          <div className="form-group mb-0 min-w-0">
            <label htmlFor="filterEndDate" className="label">To</label>
            <input id="filterEndDate" type="date" className="input" value={filters.endDate} onChange={(e: Event) => updateFilters({ endDate: (e.currentTarget as HTMLInputElement).value })} />
          </div>
        </div>
        <div className="flex flex-shrink-0 items-center justify-end gap-2 whitespace-nowrap pb-1.5 pl-1 text-[12px] text-ink-500 dark:text-ink-400">
          {refreshing ? <InlineRefreshing /> : initialLoading ? 'Loading…' : `${pagination.total} payment${pagination.total === 1 ? '' : 's'}`}
        </div>
      </div>

      {/* Payments Table */}
      <div className="card hidden lg:block">
        <div className="table-container">
          {initialLoading || (refreshing && payments.length === 0) ? (
            <DataSectionLoading variant="table" columns={9} />
          ) : (
            <table className={`table transition-opacity ${refreshing ? 'opacity-60' : ''}`} aria-busy={refreshing || undefined}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Tenant</th>
                  <th>Invoice</th>
                  <th className="text-right">Amount</th>
                  <th>Method</th>
                  <th>Reference</th>
                  <th>Status</th>
                  <th>Recorded by</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((payment) => (
                  <tr key={payment.id}>
                    <td className="whitespace-nowrap text-[12.5px] text-ink-500 dark:text-ink-400">{formatDate(payment.paid_at)}</td>
                    <td className="cell-primary">{payment.tenant_name}</td>
                    <td>
                      {payment.billing_period_start ? (
                        <>
                          <div className="cell-mono">INV-{payment.invoice_id?.slice(0, 8).toUpperCase()}</div>
                          <div className="cell-muted">
                            {formatDate(payment.billing_period_start)} → {formatDate(payment.billing_period_end!)}
                          </div>
                        </>
                      ) : (
                        <span className="text-ink-400 dark:text-ink-500">—</span>
                      )}
                    </td>
                    <td className="money whitespace-nowrap text-right">{formatCurrency(payment.amount_paisa)}</td>
                    <td><span className="badge badge-gray">{paymentMethodLabel(payment.payment_method)}</span></td>
                    <td className="cell-mono">{payment.transaction_reference || '—'}</td>
                    <td><span className={`badge ${payment.status === 'posted' ? 'badge-success' : 'badge-danger'}`}>{payment.status}</span></td>
                    <td className="text-[12.5px] text-ink-500 dark:text-ink-400">{payment.recorded_by_name}</td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        {payment.status === 'posted' && payment.invoice_id && (
                          <button type="button" onClick={() => setShowReverseConfirm(payment.id)} className="btn-icon h-8 w-8 text-red-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:border-red-500/30 dark:hover:bg-red-500/10" aria-label="Reverse payment" title="Reverse payment">
                            <RotateCcwIcon />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {payments.length === 0 && !initialLoading && !refreshing && (
                  <tr>
                    <td colSpan={9} className="py-12">
                      <div className="empty-state">
                        <div className="empty-state-icon">
                          <WalletIcon />
                        </div>
                        <p className="empty-state-title">No payments yet</p>
                        <p className="empty-state-description">
                          Record a payment against an unpaid invoice to start tracking collections.
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
        <InlinePagination
          page={pagination.page}
          pageSize={pagination.pageSize}
          total={pagination.total}
          totalPages={pagination.totalPages}
          onPageChange={setPage}
          busy={refreshing}
          itemLabel="payments"
        />
      </div>

      {/* Mobile Card List */}
      <MobileCardList
        items={payments}
        renderCard={(payment) => (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="cell-mono">INV-{payment.invoice_id?.slice(0, 8).toUpperCase() || '—'}</span>
              <span className={`badge ${payment.status === 'posted' ? 'badge-success' : 'badge-danger'}`}>{payment.status}</span>
            </div>
            <p className="font-medium">{payment.tenant_name}</p>
            <p className="text-[12.5px] text-ink-500 dark:text-ink-400">{formatDate(payment.paid_at)}</p>
            {payment.billing_period_start && (
              <p className="text-[12.5px] text-ink-500 dark:text-ink-400">
                {formatDate(payment.billing_period_start)} → {formatDate(payment.billing_period_end!)}
              </p>
            )}
            <div className="flex items-center gap-4 text-sm">
              <span className="money font-semibold">{formatCurrency(payment.amount_paisa)}</span>
              <span className="badge badge-gray">{paymentMethodLabel(payment.payment_method)}</span>
            </div>
            {payment.transaction_reference && <p className="cell-mono">Ref: {payment.transaction_reference}</p>}
            <p className="text-[12px] text-ink-500 dark:text-ink-400">Recorded by {payment.recorded_by_name}</p>
          </div>
        )}
        primaryAction={(payment) => {
          if (payment.status === 'posted' && payment.invoice_id) {
            return { content: (
              <svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
            ), ariaLabel: 'Reverse payment', onClick: () => setShowReverseConfirm(payment.id) };
          }
          return null;
        }}
        secondaryActions={(payment) => payment.status === 'posted' && payment.invoice_id ? [{
          label: 'Reverse Payment',
          icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>`,
          onClick: () => setShowReverseConfirm(payment.id),
          danger: true,
        }] : []}
        emptyState={
          <div className="empty-state">
            <div className="empty-state-icon">
              <WalletIcon />
            </div>
            <p className="empty-state-title">No payments yet</p>
            <p className="empty-state-description">Record a payment against an unpaid invoice to start tracking collections.</p>
          </div>
        }
        loading={initialLoading}
        refreshing={refreshing}
        getKey={(payment) => payment.id}
      />

      <InlinePagination
        page={pagination.page}
        pageSize={pagination.pageSize}
        total={pagination.total}
        totalPages={pagination.totalPages}
        onPageChange={setPage}
        busy={refreshing}
        itemLabel="payments"
        className="card lg:hidden"
      />

      {/* Payment Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Record Payment" size="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormSection title="Payment Details">
            <FormGrid columns={2}>
              <FormField label="Tenant" required>
                <Select
                  id="tenantId"
                  value={paymentForm.tenantId}
                  onChange={(e: Event) => handleTenantChange((e.currentTarget as HTMLSelectElement).value)}
                  required
                >
                  {tenants.map((t) => <option key={t.id} value={t.id}>{t.name} - {t.phone}</option>)}
                </Select>
              </FormField>
              <FormField label="Unpaid Invoice" required>
                <Select
                  id="invoiceId"
                  value={paymentForm.invoiceId}
                  onChange={(e: Event) => handleInvoiceChange((e.currentTarget as HTMLSelectElement).value)}
                  required
                >
                  <option value="">Select unpaid invoice</option>
                  {(tenantInvoices.length > 0 ? tenantInvoices : invoices).map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.tenant_name} · Unit {inv.unit_number} · {formatDate(inv.billing_period_start)} · Due {formatCurrency(inv.outstanding_paisa)}
                    </option>
                  ))}
                </Select>
              </FormField>
            </FormGrid>
            <FormGrid columns={2}>
              <FormField label="Amount (৳)" required hint="Enter amount in Taka">
                <Input
                  id="amountPaisa"
                  type="number"
                  value={paymentForm.amountPaisa / 100}
                  onChange={(e: Event) => setPaymentForm({ ...paymentForm, amountPaisa: Math.round((parseFloat((e.currentTarget as HTMLInputElement).value) || 0) * 100) })}
                  placeholder="10000"
                  required
                  min="1"
                  step="1"
                />
              </FormField>
              <FormField label="Payment Method" required>
                <Select
                  id="paymentMethod"
                  value={paymentForm.paymentMethod}
                  onChange={(e: Event) => setPaymentForm({ ...paymentForm, paymentMethod: (e.currentTarget as HTMLSelectElement).value })}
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
                  id="transactionReference"
                  type="text"
                  value={paymentForm.transactionReference}
                  onChange={(e: Event) => setPaymentForm({ ...paymentForm, transactionReference: (e.currentTarget as HTMLInputElement).value })}
                  placeholder="TXN123456"
                />
              </FormField>
              <FormField label="Payment Date" required>
                <Input
                  id="paidAt"
                  type="date"
                  value={paymentForm.paidAt}
                  onChange={(e: Event) => setPaymentForm({ ...paymentForm, paidAt: (e.currentTarget as HTMLInputElement).value })}
                  required
                />
              </FormField>
            </FormGrid>
          </FormSection>

          <FormActions>
            <button type="button" onClick={() => setShowModal(false)} className="btn-secondary" disabled={submitting}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={submitting || !paymentForm.invoiceId}>
              {submitting ? 'Recording...' : 'Record Payment'}
            </button>
          </FormActions>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!showReverseConfirm}
        onClose={() => setShowReverseConfirm(null)}
        onConfirm={() => handleReverse(showReverseConfirm!)}
        title="Reverse Payment"
        message="Are you sure you want to reverse this payment? This will recalculate the invoice balance."
        confirmText="Reverse"
        confirmClass="btn-danger"
      />
    </div>
  );
}

function paymentMethodLabel(method: string) {
  switch (method) {
    case 'cash': return 'Cash';
    case 'bank': return 'Bank transfer';
    case 'bkash': return 'bKash';
    case 'nagad': return 'Nagad';
    case 'card': return 'Card';
    case 'cheque': return 'Cheque';
    default: return method.charAt(0).toUpperCase() + method.slice(1);
  }
}

function PlusIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>;
}

function RotateCcwIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>;
}

function WalletIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M21 12a2.25 2.25 0 00-2.25-2.25H15a3 3 0 11-6 0H5.25A2.25 2.25 0 003 12m18 0v6a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 18v-6m18 0V9M3 12V9m18 0a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 9m18 0V6a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 6v3" /></svg>;
}
