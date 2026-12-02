import { useState, useEffect, useMemo } from 'preact/hooks';
import { route } from 'preact-router';
import { tenantApi } from '../utils/api';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
} from '../../shared/utils';
import { showToast } from '../components/Toaster';
import { PageSkeleton } from '../components/LoadingSpinner';
import { InlineRefreshing } from '../components/InlineLoading';
import { Modal, FormField, FormGrid, FormSection, FormActions, Input, Select } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState, EmptyIllustrations } from '../components/EmptyState';
import { InlineActionRow } from '../components/InlineActionRow';

interface TenantProfile {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  id_reference: string | null;
  emergency_contact: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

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
  terms: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  unitNumber: string;
  unitType: string;
  unitRent: number;
  unitDeposit: number;
  buildingName: string;
  propertyName: string;
  floorLabel: string;
}

interface DepositLedgerItem {
  agreementId: string;
  agreementStartDate: string;
  agreementEndDate: string | null;
  unitNumber: string;
  propertyName: string;
  buildingName: string;
  floorLabel: string;
  depositRequired: number;
  depositReceived: number;
  depositOutstanding: number;
  depositStatus: 'unpaid' | 'partial' | 'paid';
  depositTransactions: Array<{
    id: string;
    amountPaisa: number;
    paymentMethod: string;
    transactionReference: string | null;
    paidAt: string;
    status: string;
  }>;
}

interface Transaction {
  id: string;
  type: 'invoice' | 'rent_payment' | 'deposit_payment';
  date: string;
  billingPeriodStart?: string;
  billingPeriodEnd?: string;
  dueDate?: string;
  description: string;
  amountPaisa: number;
  paidPaisa?: number;
  outstandingPaisa?: number;
  status?: string;
  paymentMethod?: string;
  transactionReference?: string | null;
  agreementId: string;
  unitNumber: string;
  propertyName: string;
  buildingName: string;
  invoiceId?: string;
  recordedBy?: string;
}

interface Summary {
  totalBilled: number;
  totalCollected: number;
  totalOutstanding: number;
  totalDepositRequired: number;
  totalDepositReceived: number;
  depositOutstanding: number;
  agreementCount: number;
  activeAgreementCount: number;
}

interface TenantProfileData {
  tenant: TenantProfile;
  agreements: Agreement[];
  activeAgreement: Agreement | null;
  depositLedger: DepositLedgerItem[];
  transactions: Transaction[];
  summary: Summary;
}

type TransactionFilter = 'all' | 'invoice' | 'rent_payment' | 'deposit_payment';
type DateRangeFilter = 'all' | '30d' | '90d' | '1y';

export function TenantProfilePage() {
  const [data, setData] = useState<TenantProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tenantId, setTenantId] = useState<string>('');

  // UI state
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showDepositModal, setShowDepositModal] = useState(false);
  const [showAgreementModal, setShowAgreementModal] = useState(false);
  const [showTerminateConfirm, setShowTerminateConfirm] = useState<string | null>(null);
  const [transactionFilter, setTransactionFilter] = useState<TransactionFilter>('all');
  const [dateFilter, setDateFilter] = useState<DateRangeFilter>('all');
  const [paymentForm, setPaymentForm] = useState({
    invoiceId: '',
    amountPaisa: 0,
    paymentMethod: 'cash' as const,
    transactionReference: '',
    paidAt: formatDate(new Date()),
  });
  const [depositForm, setDepositForm] = useState({
    agreementId: '',
    amountPaisa: 0,
    paymentMethod: 'cash' as const,
    transactionReference: '',
    paidAt: formatDate(new Date()),
  });

  // Extract tenantId from URL
  useEffect(() => {
    const path = window.location.pathname;
    const match = path.match(/\/tenants\/([^/]+)/);
    if (match) {
      setTenantId(match[1]);
    }
  }, []);

  const loadData = async () => {
    if (!tenantId) return;
    try {
      setLoading(true);
      setError(null);
      const res = await tenantApi.get(tenantId);
      if (res.success) {
        setData(res.data);
      } else {
        setError(res.error || 'Failed to load tenant profile');
      }
    } catch (error: any) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [tenantId]);

  const handleRecordPayment = async (e: Event) => {
    e.preventDefault();
    if (!paymentForm.invoiceId || paymentForm.amountPaisa <= 0) {
      showToast({ type: 'warning', title: 'Invalid payment', message: 'Select an invoice and enter amount' });
      return;
    }
    try {
      const res = await (await import('../utils/api')).paymentApi.create({
        tenantId,
        invoiceId: paymentForm.invoiceId,
        amountPaisa: paymentForm.amountPaisa,
        paymentMethod: paymentForm.paymentMethod,
        transactionReference: paymentForm.transactionReference || undefined,
        paidAt: paymentForm.paidAt,
      });
      if (res.success) {
        showToast({ type: 'success', title: 'Payment recorded' });
        setShowPaymentModal(false);
        loadData();
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to record payment', message: error.message });
    }
  };

  const handleRecordDeposit = async (e: Event) => {
    e.preventDefault();
    if (!depositForm.agreementId || depositForm.amountPaisa <= 0) {
      showToast({ type: 'warning', title: 'Invalid deposit', message: 'Select agreement and enter amount' });
      return;
    }
    try {
      // Use payment API with null invoice_id for deposit
      const res = await (await import('../utils/api')).paymentApi.create({
        tenantId,
        invoiceId: '', // Will be handled by server
        amountPaisa: depositForm.amountPaisa,
        paymentMethod: depositForm.paymentMethod,
        transactionReference: depositForm.transactionReference || undefined,
        paidAt: depositForm.paidAt,
      });
      if (res.success) {
        showToast({ type: 'success', title: 'Deposit recorded' });
        setShowDepositModal(false);
        loadData();
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to record deposit', message: error.message });
    }
  };

  const handleTerminateAgreement = async (agreementId: string) => {
    try {
      const res = await (await import('../utils/api')).agreementApi.update(agreementId, { status: 'terminated' });
      if (res.success) {
        showToast({ type: 'success', title: 'Agreement terminated' });
        loadData();
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to terminate', message: error.message });
    }
    setShowTerminateConfirm(null);
  };

  const filteredTransactions = useMemo(() => {
    if (!data) return [];
    let result = data.transactions;

    if (transactionFilter !== 'all') {
      result = result.filter(t => t.type === transactionFilter);
    }

    if (dateFilter !== 'all') {
      const days = dateFilter === '30d' ? 30 : dateFilter === '90d' ? 90 : 365;
      const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      result = result.filter(t => new Date(t.date) >= cutoff);
    }

    return result;
  }, [data, transactionFilter, dateFilter]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active': return 'badge-success';
      case 'expired': return 'badge-warning';
      case 'terminated': return 'badge-danger';
      case 'pending': return 'badge-info';
      case 'moved_out': return 'badge-warning';
      case 'inactive': return 'badge-gray';
      default: return 'badge-gray';
    }
  };

  const getTransactionTypeLabel = (type: string) => {
    switch (type) {
      case 'invoice': return 'Invoice';
      case 'rent_payment': return 'Rent Payment';
      case 'deposit_payment': return 'Deposit Payment';
      default: return type;
    }
  };

  const getTransactionTypeBadge = (type: string) => {
    switch (type) {
      case 'invoice': return 'badge-info';
      case 'rent_payment': return 'badge-success';
      case 'deposit_payment': return 'badge-warning';
      default: return 'badge-gray';
    }
  };

  if (loading && !data) return <PageSkeleton variant="tenants" />;

  if (!data) {
    return (
      <div className="space-y-6">
        <div className="page-header">
          <div>
            <h1 className="page-title">Tenant Profile</h1>
          </div>
        </div>
        <div className="card">
          <div className="p-8 text-center">
            <p className="text-ink-500 dark:text-ink-400">{error || 'Tenant not found'}</p>
            <button onClick={() => route('/tenants')} className="btn-primary mt-4">Back to Tenants</button>
          </div>
        </div>
      </div>
    );
  }

  const { tenant, agreements, activeAgreement, depositLedger, transactions, summary } = data;

  return (
    <div className="space-y-6" aria-busy={loading || undefined}>
      {/* Header */}
      <div className="page-header flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5 mb-2">
            <h1 className="page-title">{tenant.name}</h1>
            <span className={`badge ${getStatusBadge(tenant.status)}`}>{tenant.status}</span>
            {loading && <InlineRefreshing />}
          </div>
          <p className="page-subtitle">
            {tenant.phone} {tenant.email ? `· ${tenant.email}` : ''} {tenant.id_reference ? `· ID: ${tenant.id_reference}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {activeAgreement && (
            <button
              onClick={() => {
                setPaymentForm(prev => ({ ...prev, invoiceId: '', amountPaisa: 0 }));
                setShowPaymentModal(true);
              }}
              className="btn-primary"
            >
              <WalletIcon /> Record Payment
            </button>
          )}
          {depositLedger.some(d => d.depositOutstanding > 0) && (
            <button onClick={() => { setShowDepositModal(true); }} className="btn-secondary">
              <WalletIcon /> Record Deposit
            </button>
          )}
          {activeAgreement && (
            <button onClick={() => route(`/agreements?tenant=${tenantId}`)} className="btn-secondary">
              <DocumentCurrencyIcon /> View Agreement
            </button>
          )}
        </div>
      </div>

      {/* Active Tenancy Summary */}
      {activeAgreement && (
        <div className="card p-4 bg-brand-50 dark:bg-brand-500/10 border border-brand-200 dark:border-brand-500/20">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="avatar h-12 w-12 bg-brand-100 dark:bg-brand-900/30">
                <UserIcon className="h-6 w-6 text-brand-600 dark:text-brand-400" />
              </div>
              <div>
                <p className="text-sm text-ink-500 dark:text-ink-400">Active Tenancy</p>
                <p className="font-semibold text-lg text-ink-900 dark:text-white">
                  {activeAgreement.unitNumber} · {activeAgreement.propertyName} · {activeAgreement.buildingName} · {activeAgreement.floorLabel}
                </p>
                <p className="text-sm text-ink-500 dark:text-ink-400">
                  Since {formatDate(activeAgreement.start_date)} {activeAgreement.end_date ? `· Until ${formatDate(activeAgreement.end_date)}` : '· Open-ended'}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3 text-left sm:flex sm:items-center sm:gap-6">
              <div className="min-w-0">
                <p className="text-[12px] text-ink-500 dark:text-ink-400">Monthly Rent</p>
                <p className="money text-[15px] sm:text-xl font-bold text-ink-900 dark:text-white">{formatCurrency(activeAgreement.monthly_rent_paisa)}</p>
              </div>
              <div className="min-w-0">
                <p className="text-[12px] text-ink-500 dark:text-ink-400">Due Day</p>
                <p className="text-[15px] sm:text-base font-semibold text-ink-900 dark:text-white">{activeAgreement.rent_due_day}</p>
              </div>
              <div className="min-w-0">
                <p className="text-[12px] text-ink-500 dark:text-ink-400">Deposit</p>
                <p className="money text-[15px] sm:text-base font-semibold text-ink-900 dark:text-white">{formatCurrency(activeAgreement.security_deposit_paisa)}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Financial Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Billed"
          value={formatCurrency(summary.totalBilled)}
          icon={InvoiceIcon}
          color="bg-blue-500"
        />
        <StatCard
          label="Collected"
          value={formatCurrency(summary.totalCollected)}
          icon={CheckCircleIcon}
          color="bg-emerald-500"
        />
        <StatCard
          label="Outstanding Rent"
          value={formatCurrency(summary.totalOutstanding)}
          icon={AlertCircleIcon}
          color={summary.totalOutstanding > 0 ? 'bg-red-500' : 'bg-emerald-500'}
        />
        <StatCard
          label="Deposit Outstanding"
          value={formatCurrency(summary.depositOutstanding)}
          icon={WalletIcon}
          color={summary.depositOutstanding > 0 ? 'bg-amber-500' : 'bg-emerald-500'}
        />
      </div>

      {/* Deposit Ledger */}
      <div className="card">
        <div className="card-header flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h2 className="card-title">Security Deposit Ledger</h2>
          {depositLedger.some(d => d.depositOutstanding > 0) && (
            <button onClick={() => setShowDepositModal(true)} className="btn-secondary btn-sm self-start sm:self-auto">
              <WalletIcon /> Record Deposit
            </button>
          )}
        </div>
        <div className="card-body p-0">
          {depositLedger.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-ink-500 dark:text-ink-400">No deposit records</p>
            </div>
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Agreement / Unit</th>
                    <th className="text-right">Required</th>
                    <th className="text-right">Received</th>
                    <th className="text-right">Outstanding</th>
                    <th>Status</th>
                    <th>Transactions</th>
                  </tr>
                </thead>
                <tbody>
                  {depositLedger.map(item => (
                    <tr key={item.agreementId}>
                      <td className="cell-primary">
                        <div>{item.unitNumber} · {item.propertyName}</div>
                        <div className="cell-muted text-[11px]">{item.buildingName} · {item.floorLabel} · {formatDate(item.agreementStartDate)}</div>
                      </td>
                      <td className="money text-right">{formatCurrency(item.depositRequired)}</td>
                      <td className="money text-right">{formatCurrency(item.depositReceived)}</td>
                      <td className={`money text-right font-medium ${item.depositOutstanding > 0 ? 'text-red-600 dark:text-red-400' : ''}`}>{formatCurrency(item.depositOutstanding)}</td>
                      <td><span className={`badge ${item.depositStatus === 'paid' ? 'badge-success' : item.depositStatus === 'partial' ? 'badge-warning' : 'badge-gray'}`}>{item.depositStatus}</span></td>
                      <td>
                        <div className="flex flex-col gap-1">
                          {item.depositTransactions.map(tx => (
                            <div key={tx.id} className="text-[11px] text-ink-500 dark:text-ink-400">
                              {formatDate(tx.paidAt)} · {formatCurrency(tx.amountPaisa)} · {tx.paymentMethod}
                            </div>
                          ))}
                          {item.depositTransactions.length === 0 && <span className="text-[11px] text-ink-400">No payments</span>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Agreement History */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Agreement History</h2>
        </div>
        <div className="card-body p-0">
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Unit</th>
                  <th>Property / Building</th>
                  <th>Start Date</th>
                  <th>End Date</th>
                  <th className="text-right">Monthly Rent</th>
                  <th className="text-right">Deposit</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {agreements.map(ag => (
                  <tr key={ag.id}>
                    <td className="cell-primary whitespace-nowrap">{ag.unitNumber}</td>
                    <td>
                      <div className="text-[13px]">{ag.propertyName}</div>
                      <div className="cell-muted">{ag.buildingName} · {ag.floorLabel}</div>
                    </td>
                    <td className="whitespace-nowrap text-[12.5px]">{formatDate(ag.start_date)}</td>
                    <td className="whitespace-nowrap text-[12.5px]">{ag.end_date ? formatDate(ag.end_date) : '—'}</td>
                    <td className="money whitespace-nowrap text-right">{formatCurrency(ag.monthly_rent_paisa)}</td>
                    <td className="money whitespace-nowrap text-right">{formatCurrency(ag.security_deposit_paisa)}</td>
                    <td><span className={`badge ${getStatusBadge(ag.status)}`}>{ag.status}</span></td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        {ag.status === 'active' && (
                          <button
                            onClick={() => setShowTerminateConfirm(ag.id)}
                            className="btn-icon h-8 w-8 text-red-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:border-red-500/30 dark:hover:bg-red-500/10"
                            aria-label="Terminate agreement"
                          >
                            <XIcon />
                          </button>
                        )}
                        <button
                          onClick={() => route(`/invoices?tenant=${tenantId}&agreement=${ag.id}`)}
                          className="btn-icon h-8 w-8"
                          aria-label="View invoices"
                        >
                          <DocumentCurrencyIcon />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Transaction Ledger */}
      <div className="card">
        <div className="card-header flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h2 className="card-title">Transaction Ledger</h2>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={transactionFilter}
              onChange={(e: Event) => setTransactionFilter((e.currentTarget as HTMLSelectElement).value as TransactionFilter)}
              className="input input-sm w-full sm:w-auto"
            >
              <option value="all">All Types</option>
              <option value="invoice">Invoices</option>
              <option value="rent_payment">Rent Payments</option>
              <option value="deposit_payment">Deposit Payments</option>
            </select>
            <select
              value={dateFilter}
              onChange={(e: Event) => setDateFilter((e.currentTarget as HTMLSelectElement).value as DateRangeFilter)}
              className="input input-sm w-full sm:w-auto"
            >
              <option value="all">All Time</option>
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
              <option value="1y">Last Year</option>
            </select>
            <span className="text-[11px] text-ink-500 dark:text-ink-400 whitespace-nowrap">{filteredTransactions.length} transactions</span>
          </div>
        </div>
        <div className="card-body p-0">
          {filteredTransactions.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-ink-500 dark:text-ink-400">No transactions found</p>
            </div>
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Description</th>
                    <th>Unit / Property</th>
                    <th className="text-right">Amount</th>
                    <th className="text-right">Paid / Outstanding</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTransactions.map(tx => (
                    <tr key={tx.id}>
                      <td className="whitespace-nowrap text-[12.5px]">{formatDate(tx.date)}</td>
                      <td><span className={`badge ${getTransactionTypeBadge(tx.type)}`}>{getTransactionTypeLabel(tx.type)}</span></td>
                      <td className="cell-primary max-w-xs truncate" title={tx.description}>{tx.description}</td>
                      <td>
                        <div className="text-[13px]">{tx.unitNumber}</div>
                        <div className="cell-muted text-[11px]">{tx.propertyName} · {tx.buildingName}</div>
                      </td>
                      <td className="money whitespace-nowrap text-right">{formatCurrency(tx.amountPaisa)}</td>
                      <td className="text-right">
                        {tx.type === 'invoice' && (
                          <>
                            <div className="money text-[12.5px]">{formatCurrency(tx.paidPaisa || 0)} paid</div>
                            <div className={`money text-[12.5px] ${tx.outstandingPaisa && tx.outstandingPaisa > 0 ? 'text-red-600 dark:text-red-400' : ''}`}>{formatCurrency(tx.outstandingPaisa || 0)} outstanding</div>
                          </>
                        )}
                        {tx.type === 'rent_payment' && (
                          <div className="money text-[12.5px] text-emerald-600 dark:text-emerald-400">{formatCurrency(tx.amountPaisa)}</div>
                        )}
                        {tx.type === 'deposit_payment' && (
                          <div className="money text-[12.5px] text-amber-600 dark:text-amber-400">{formatCurrency(tx.amountPaisa)}</div>
                        )}
                      </td>
                      <td>
                        {tx.status && <span className={`badge ${tx.status === 'paid' ? 'badge-success' : tx.status === 'partial' ? 'badge-warning' : tx.status === 'overdue' ? 'badge-danger' : tx.status === 'posted' ? 'badge-success' : 'badge-gray'}`}>{tx.status}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      <Modal isOpen={showPaymentModal} onClose={() => setShowPaymentModal(false)} title="Record Rent Payment" size="md">
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <FormField label="Invoice" required>
            <Select
              value={paymentForm.invoiceId}
              onChange={(e: Event) => setPaymentForm(prev => ({ ...prev, invoiceId: (e.currentTarget as HTMLSelectElement).value }))}
              required
            >
              <option value="">Select invoice</option>
              {transactions
                .filter(t => t.type === 'invoice' && (t.outstandingPaisa || 0) > 0)
                .map(tx => (
                  <option key={tx.id} value={tx.id}>
                    {tx.billingPeriodStart} to {tx.billingPeriodEnd} · {formatCurrency(tx.amountPaisa)} · Outstanding: {formatCurrency(tx.outstandingPaisa || 0)}
                  </option>
                ))}
            </Select>
          </FormField>
          <FormGrid columns={2}>
            <FormField label="Amount (৳)" required>
              <Input
                type="number"
                value={paymentForm.amountPaisa / 100}
                onChange={(e: Event) => setPaymentForm(prev => ({ ...prev, amountPaisa: parseFloat((e.currentTarget as HTMLInputElement).value) * 100 }))}
                placeholder="25000"
                required
                min="1"
                step="1"
              />
            </FormField>
            <FormField label="Paid Date" required>
              <Input
                type="date"
                value={paymentForm.paidAt}
                onChange={(e: Event) => setPaymentForm(prev => ({ ...prev, paidAt: (e.currentTarget as HTMLInputElement).value }))}
                required
              />
            </FormField>
          </FormGrid>
          <FormGrid columns={2}>
            <FormField label="Payment Method">
              <Select
                value={paymentForm.paymentMethod}
                onChange={(e: Event) => setPaymentForm(prev => ({ ...prev, paymentMethod: (e.currentTarget as HTMLSelectElement).value as any }))}
              >
                <option value="cash">Cash</option>
                <option value="bank">Bank Transfer</option>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="other">Other</option>
              </Select>
            </FormField>
            <FormField label="Transaction Reference">
              <Input
                value={paymentForm.transactionReference}
                onChange={(e: Event) => setPaymentForm(prev => ({ ...prev, transactionReference: (e.currentTarget as HTMLInputElement).value }))}
                placeholder="Optional"
              />
            </FormField>
          </FormGrid>
          <FormActions>
            <button type="button" onClick={() => setShowPaymentModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Record Payment</button>
          </FormActions>
        </form>
      </Modal>

      <Modal isOpen={showDepositModal} onClose={() => setShowDepositModal(false)} title="Record Deposit Payment" size="md">
        <form onSubmit={handleRecordDeposit} className="space-y-4">
          <FormField label="Agreement" required>
            <Select
              value={depositForm.agreementId}
              onChange={(e: Event) => setDepositForm(prev => ({ ...prev, agreementId: (e.currentTarget as HTMLSelectElement).value }))}
              required
            >
              <option value="">Select agreement</option>
              {depositLedger
                .filter(d => d.depositOutstanding > 0)
                .map(d => (
                  <option key={d.agreementId} value={d.agreementId}>
                    {d.unitNumber} · {d.propertyName} · Outstanding: {formatCurrency(d.depositOutstanding)}
                  </option>
                ))}
            </Select>
          </FormField>
          <FormGrid columns={2}>
            <FormField label="Amount (৳)" required>
              <Input
                type="number"
                value={depositForm.amountPaisa / 100}
                onChange={(e: Event) => setDepositForm(prev => ({ ...prev, amountPaisa: parseFloat((e.currentTarget as HTMLInputElement).value) * 100 }))}
                placeholder="50000"
                required
                min="1"
                step="1"
              />
            </FormField>
            <FormField label="Paid Date" required>
              <Input
                type="date"
                value={depositForm.paidAt}
                onChange={(e: Event) => setDepositForm(prev => ({ ...prev, paidAt: (e.currentTarget as HTMLInputElement).value }))}
                required
              />
            </FormField>
          </FormGrid>
          <FormGrid columns={2}>
            <FormField label="Payment Method">
              <Select
                value={depositForm.paymentMethod}
                onChange={(e: Event) => setDepositForm(prev => ({ ...prev, paymentMethod: (e.currentTarget as HTMLSelectElement).value as any }))}
              >
                <option value="cash">Cash</option>
                <option value="bank">Bank Transfer</option>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="other">Other</option>
              </Select>
            </FormField>
            <FormField label="Transaction Reference">
              <Input
                value={depositForm.transactionReference}
                onChange={(e: Event) => setDepositForm(prev => ({ ...prev, transactionReference: (e.currentTarget as HTMLInputElement).value }))}
                placeholder="Optional"
              />
            </FormField>
          </FormGrid>
          <FormActions>
            <button type="button" onClick={() => setShowDepositModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Record Deposit</button>
          </FormActions>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!showTerminateConfirm}
        onClose={() => setShowTerminateConfirm(null)}
        onConfirm={() => handleTerminateAgreement(showTerminateConfirm!)}
        title="Terminate Agreement"
        message="Are you sure you want to terminate this agreement? The unit will become vacant and the tenant's tenancy will end."
        confirmText="Terminate"
        confirmClass="btn-danger"
      />
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  color,
}: {
  label: string;
  value: string | number;
  icon: (props: { className?: string }) => preact.JSX.Element;
  color: string;
}) {
  return (
    <div className="stat-card">
      <div className="flex items-center justify-between gap-2">
        <p className="stat-label truncate">{label}</p>
        <span className={`stat-icon h-7 w-7 sm:h-8 sm:w-8 ${color} text-white ring-0`}>
          <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </span>
      </div>
      <p className="stat-value text-[17px] sm:text-[22px]">{value}</p>
    </div>
  );
}

// Icons
function InvoiceIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>;
}

function CheckCircleIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
}

function AlertCircleIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>;
}

function WalletIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" /></svg>;
}

function UserIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>;
}

function XIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>;
}

function DocumentCurrencyIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>;
}