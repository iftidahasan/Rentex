import { useState, useEffect } from 'preact/hooks';
import { paymentApi, tenantApi, invoiceApi } from '../utils/api';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  generateId,
  getCurrentDateInDhaka,
} from '../../shared/utils';
import { showToast } from '../components/Toaster';
import { PageSkeleton } from '../components/LoadingSpinner';
import { Modal, FormField, FormGrid, FormSection, FormActions, Input, Select } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';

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

export function PaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [filters, setFilters] = useState({ tenantId: '', invoiceId: '', status: '', startDate: '', endDate: '' });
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

  const loadData = async () => {
    try {
      setLoading(true);
      const [paymentsRes, tenantsRes, invoicesRes] = await Promise.all([
        paymentApi.list(filters),
        tenantApi.list({ status: 'active' }),
        invoiceApi.list({ status: 'issued,partial,overdue', pageSize: 100 }),
      ]);
      if (paymentsRes.success) setPayments(paymentsRes.data.payments);
      if (tenantsRes.success) setTenants(tenantsRes.data.tenants);
      if (invoicesRes.success) {
        const unpaid = (invoicesRes.data.invoices as Invoice[]).filter((inv) => inv.outstanding_paisa > 0);
        setInvoices(unpaid);
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to load data', message: error.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filters.tenantId, filters.invoiceId, filters.status, filters.startDate, filters.endDate]);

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
        loadData();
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
        loadData();
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to reverse', message: error.message });
    }
    setShowReverseConfirm(null);
  };

  const tenantInvoices = paymentForm.tenantId
    ? invoices.filter((inv) => inv.tenant_id === paymentForm.tenantId)
    : invoices;

  if (loading) return <PageSkeleton variant="payments" />;

  return (
    <div className="space-y-6">
      <div className="page-header flex flex-col sm:flex-row sm:items-center gap-4">
        <h1 className="page-title">Payments</h1>
        <button type="button" onClick={openCreateModal} className="btn-primary">
          <PlusIcon className="w-5 h-5 mr-2" /> Record Payment
        </button>
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="form-group mb-0">
            <label htmlFor="filterTenantId" className="label">Tenant</label>
            <select id="filterTenantId" className="input" value={filters.tenantId} onChange={(e: Event) => setFilters({ ...filters, tenantId: (e.currentTarget as HTMLSelectElement).value })}>
              <option value="">All Tenants</option>
              {tenants.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div className="form-group mb-0">
            <label htmlFor="filterStatus" className="label">Status</label>
            <select id="filterStatus" className="input" value={filters.status} onChange={(e: Event) => setFilters({ ...filters, status: (e.currentTarget as HTMLSelectElement).value })}>
              <option value="">All Statuses</option>
              <option value="posted">Posted</option>
              <option value="reversed">Reversed</option>
            </select>
          </div>
          <div className="form-group mb-0">
            <label htmlFor="filterStartDate" className="label">From</label>
            <input id="filterStartDate" type="date" className="input" value={filters.startDate} onChange={(e: Event) => setFilters({ ...filters, startDate: (e.currentTarget as HTMLInputElement).value })} />
          </div>
          <div className="form-group mb-0">
            <label htmlFor="filterEndDate" className="label">To</label>
            <input id="filterEndDate" type="date" className="input" value={filters.endDate} onChange={(e: Event) => setFilters({ ...filters, endDate: (e.currentTarget as HTMLInputElement).value })} />
          </div>
        </div>
      </div>

      {/* Payments Table */}
      <div className="card">
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Tenant</th>
                <th>Invoice</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Reference</th>
                <th>Status</th>
                <th>Recorded By</th>
                <th className="w-24">Actions</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment) => (
                <tr key={payment.id}>
                  <td>{formatDateTime(payment.paid_at)}</td>
                  <td className="font-medium">{payment.tenant_name}</td>
                  <td>
                    {payment.billing_period_start ? (
                      <>
                        <div className="font-mono text-sm">{payment.invoice_id?.slice(0, 8)}...</div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          {formatDate(payment.billing_period_start)} - {formatDate(payment.billing_period_end!)}
                        </div>
                      </>
                    ) : (
                      <span className="text-gray-500 dark:text-gray-400">-</span>
                    )}
                  </td>
                  <td className="money">{formatCurrency(payment.amount_paisa)}</td>
                  <td><span className="badge badge-gray">{payment.payment_method}</span></td>
                  <td>{payment.transaction_reference || '-'}</td>
                  <td><span className={`badge ${payment.status === 'posted' ? 'badge-success' : 'badge-danger'}`}>{payment.status}</span></td>
                  <td>{payment.recorded_by_name}</td>
                  <td>
                    <div className="flex items-center gap-1">
                      {payment.status === 'posted' && payment.invoice_id && (
                        <button type="button" onClick={() => setShowReverseConfirm(payment.id)} className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-red-500" aria-label="Reverse" title="Reverse">
                          <RotateCcwIcon className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {payments.length === 0 && (
                <tr>
                  <td colSpan={9} className="text-center py-12 text-gray-500 dark:text-gray-400">
                    No payments found. Click "Record Payment" to create one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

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

function PlusIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>;
}

function RotateCcwIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>;
}
