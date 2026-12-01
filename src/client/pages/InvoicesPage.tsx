import { useState, useEffect, useRef, useCallback } from 'preact/hooks';
import { invoiceApi, agreementApi, reminderApi } from '../utils/api';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  getCurrentDateInDhaka,
  getMonthStart,
  getMonthEnd,
} from '../../shared/utils';
import { buildWhatsAppUrl } from '../../shared/reminders';
import { showToast } from '../components/Toaster';
import { PageSkeleton } from '../components/LoadingSpinner';
import { Modal, FormField, FormGrid, FormSection, FormActions, Input, Select, Textarea, RadioGroup } from '../components/Modal';
import { InlineActionRow, ExpandablePaymentForm, ExpandableReminderForm } from '../components/InlineActionRow';
import { EmptyState, EmptyIllustrations } from '../components/EmptyState';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MobileCardList } from '../components/MobileCardList';
import { DataSectionLoading, InlineRefreshing } from '../components/InlineLoading';
import { InlinePagination } from '../components/InlinePagination';
import { useInlineQuery } from '../hooks/useInlineQuery';

interface Invoice {
  id: string;
  agreement_id: string;
  billing_period_start: string;
  billing_period_end: string;
  issue_date: string;
  due_date: string;
  rent_amount_paisa: number;
  additional_charges_paisa: number;
  discount_paisa: number;
  total_paisa: number;
  status: string;
  paid_paisa: number;
  outstanding_paisa: number;
  tenant_name: string;
  unit_number: string;
  building_name: string;
  property_name: string;
}

interface Agreement {
  id: string;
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

export function InvoicesPage() {
  const [agreements, setAgreements] = useState<Agreement[]>([]);
  const [generating, setGenerating] = useState(false);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ status: '', agreementId: '', tenantId: '', startDate: '', endDate: '' });

  const invoicesQuery = useInlineQuery(
    async () => {
      const res = await invoiceApi.list({ ...filters, page, pageSize: PAGE_SIZE });
      if (!res.success) {
        return { invoices: [] as Invoice[], pagination: { ...EMPTY_PAGINATION, page } };
      }
      return {
        invoices: res.data.invoices as Invoice[],
        pagination: (res.data.pagination ?? { ...EMPTY_PAGINATION, page }) as Pagination,
      };
    },
    [filters.status, filters.agreementId, filters.tenantId, filters.startDate, filters.endDate, page],
    {
      initialData: { invoices: [] as Invoice[], pagination: EMPTY_PAGINATION },
      onError: (error: any) => {
        showToast({ type: 'error', title: 'Failed to load invoices', message: error.message });
      },
    }
  );
  const { data: invoiceList, initialLoading, refreshing, reload } = invoicesQuery;
  const invoices = invoiceList.invoices;
  const pagination = invoiceList.pagination;

  const updateFilters = (patch: Partial<typeof filters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setPage(1);
  };

  // If voiding/deleting the last row shortens the result set, fall back to the
  // last valid page instead of showing an empty page.
  useEffect(() => {
    if (pagination.totalPages > 0 && page > pagination.totalPages) {
      setPage(pagination.totalPages);
    }
  }, [page, pagination.totalPages]);

  // Agreement options only power the generate modal. Fetch them once; changing
  // an invoice filter must not re-download reference data.
  useEffect(() => {
    agreementApi.list({ status: 'active' })
      .then((res) => {
        if (res.success) setAgreements(res.data.agreements);
      })
      .catch((error: any) => {
        showToast({ type: 'error', title: 'Failed to load agreements', message: error.message });
      });
  }, []);

  // Detail modal state
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState<{ invoice: Invoice; payments: any[] } | null>(null);
  const [showVoidConfirm, setShowVoidConfirm] = useState<string | null>(null);

  // Generate modal state
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [generateForm, setGenerateForm] = useState({
    billingPeriodStart: '',
    billingPeriodEnd: '',
    agreementIds: [] as string[],
  });
  const [previewData, setPreviewData] = useState<any[]>([]);

  // Reminder modal state
  const [showReminderModal, setShowReminderModal] = useState(false);
  const [reminderInvoice, setReminderInvoice] = useState<Invoice | null>(null);
  const [reminderContext, setReminderContext] = useState<any>(null);
  const [reminderLoading, setReminderLoading] = useState(false);
  const [reminderForm, setReminderForm] = useState({ language: 'en' as 'en' | 'bn', messageText: '' });
  const [sendingReminder, setSendingReminder] = useState(false);
  const [blockedWhatsappUrl, setBlockedWhatsappUrl] = useState<string | null>(null);
  const [prefetchCache, setPrefetchCache] = useState<Record<string, any>>({});
  const prefetchTimeoutRef = useRef<Record<string, NodeJS.Timeout>>({});

  const prefetchReminderContext = useCallback(async (invoiceId: string) => {
    if (prefetchCache[invoiceId] || prefetchTimeoutRef.current[invoiceId]) return;

    prefetchTimeoutRef.current[invoiceId] = setTimeout(async () => {
      try {
        const res = await reminderApi.getContext(invoiceId);
        if (res.success) {
          setPrefetchCache(prev => ({ ...prev, [invoiceId]: res.data }));
        }
      } catch (error) {
        // Silently fail prefetch
      }
    }, 150); // Debounce 150ms
  }, [prefetchCache]);

  const handleReminderMouseEnter = (invoiceId: string) => {
    prefetchReminderContext(invoiceId);
  };

  const openDetailModal = async (invoiceId: string) => {
    setShowDetailModal(true);
    setDetailLoading(true);
    try {
      const res = await invoiceApi.get(invoiceId);
      if (res.success) {
        setDetailData(res.data);
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to load invoice details', message: error.message });
      setShowDetailModal(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleVoidInvoice = async (invoiceId: string) => {
    try {
      const res = await invoiceApi.void(invoiceId);
      if (res.success) {
        showToast({ type: 'success', title: 'Invoice voided' });
        setShowVoidConfirm(null);
        setShowDetailModal(false);
        reload();
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Cannot void invoice', message: error.message });
      setShowVoidConfirm(null);
    }
  };

  const openGenerateModal = () => {
    const todayDhaka = getCurrentDateInDhaka();
    setGenerateForm({
      billingPeriodStart: getMonthStart(todayDhaka),
      billingPeriodEnd: getMonthEnd(todayDhaka),
      agreementIds: [],
    });
    setPreviewData([]);
    setShowGenerateModal(true);
  };

  const handlePreview = async () => {
    if (generateForm.agreementIds.length === 0) {
      showToast({ type: 'warning', title: 'No agreements selected', message: 'Please select at least one agreement' });
      return;
    }
    try {
      const res = await invoiceApi.preview({
        billingPeriodStart: generateForm.billingPeriodStart,
        billingPeriodEnd: generateForm.billingPeriodEnd,
        agreementIds: generateForm.agreementIds,
      });
      if (res.success) setPreviewData(res.data.preview);
    } catch (error: any) {
      showToast({ type: 'error', title: 'Preview failed', message: error.message });
    }
  };

  const handleGenerate = async () => {
    if (generateForm.agreementIds.length === 0) return;
    try {
      setGenerating(true);
      const res = await invoiceApi.generate({
        billingPeriodStart: generateForm.billingPeriodStart,
        billingPeriodEnd: generateForm.billingPeriodEnd,
        agreementIds: generateForm.agreementIds,
      });
      if (res.success) {
        showToast({ type: 'success', title: 'Invoices generated', message: `Created ${res.data.created.length} invoices, skipped ${res.data.skipped.length} duplicates` });
        reload();
        setShowGenerateModal(false);
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Generation failed', message: error.message });
    } finally {
      setGenerating(false);
    }
  };

  const openReminderModal = async (invoice: Invoice) => {
    setReminderInvoice(invoice);
    setBlockedWhatsappUrl(null);

    // Use prefetched data if available
    if (prefetchCache[invoice.id]) {
      setReminderContext(prefetchCache[invoice.id]);
      setReminderForm({
        language: 'en',
        messageText: prefetchCache[invoice.id].templates.en,
      });
      setShowReminderModal(true);
      return;
    }

    setReminderLoading(true);
    try {
      const res = await reminderApi.getContext(invoice.id);
      if (res.success) {
        setReminderContext(res.data);
        setReminderForm({
          language: 'en',
          messageText: res.data.templates.en,
        });
        setShowReminderModal(true);
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to load reminder', message: error.message });
    } finally {
      setReminderLoading(false);
    }
  };

  const handleLanguageChange = (lang: string) => {
    if (!reminderContext?.templates) return;
    setBlockedWhatsappUrl(null);
    const validLang = lang === 'bn' ? 'bn' : 'en';
    setReminderForm({
      language: validLang,
      messageText: reminderContext.templates[validLang] || reminderForm.messageText,
    });
  };

  const recordWhatsAppOpen = async (messageText: string) => {
    if (!reminderInvoice) return;
    setSendingReminder(true);
    try {
      const res = await reminderApi.sendWhatsApp(reminderInvoice.id, {
        language: reminderForm.language,
        messageText,
      });
      if (res.success) {
        showToast({
          type: 'success',
          title: 'WhatsApp opened',
          message: 'Press "Send" in WhatsApp to deliver the reminder.',
        });
        setBlockedWhatsappUrl(null);
        setShowReminderModal(false);
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to log reminder', message: error.message });
    } finally {
      setSendingReminder(false);
    }
  };

  const handleSendReminder = async () => {
    if (!reminderInvoice || !reminderContext?.phone?.valid || !reminderContext?.phone?.normalized) return;
    const trimmedMessage = reminderForm.messageText.trim();
    if (!trimmedMessage) {
      showToast({ type: 'warning', title: 'Empty message', message: 'Please enter a reminder message.' });
      return;
    }

    const whatsappUrl = buildWhatsAppUrl(reminderContext.phone.normalized, trimmedMessage);
    const popup = window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
    if (!popup) {
      setBlockedWhatsappUrl(whatsappUrl);
      showToast({
        type: 'warning',
        title: 'Popup blocked',
        message: 'WhatsApp did not open, so no reminder was logged. Use the direct link below.',
      });
      return;
    }

    await recordWhatsAppOpen(trimmedMessage);
  };

  const canRemind = (invoice: Invoice) => {
    const eligibleStatuses = ['issued', 'partial', 'overdue'];
    return eligibleStatuses.includes(invoice.status) && invoice.outstanding_paisa > 0;
  };

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">Rent invoices</h1>
          <p className="page-subtitle">Billing, collection status and WhatsApp reminders for every agreement.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={openGenerateModal} className="btn-primary">
            <DocumentPlusIcon /> Generate rent
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="toolbar">
        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="form-group mb-0 min-w-0">
            <label htmlFor="status" className="label">Status</label>
            <select id="status" className="input" value={filters.status} onChange={(e: Event) => updateFilters({ status: (e.currentTarget as HTMLSelectElement).value })}>
              <option value="">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="issued">Issued</option>
              <option value="paid">Paid</option>
              <option value="partial">Partial</option>
              <option value="overdue">Overdue</option>
              <option value="void">Void</option>
            </select>
          </div>
          <div className="form-group mb-0 min-w-0">
            <label htmlFor="startDate" className="label">From</label>
            <input id="startDate" type="date" className="input" value={filters.startDate} onChange={(e: Event) => updateFilters({ startDate: (e.currentTarget as HTMLInputElement).value })} />
          </div>
          <div className="form-group mb-0 min-w-0">
            <label htmlFor="endDate" className="label">To</label>
            <input id="endDate" type="date" className="input" value={filters.endDate} onChange={(e: Event) => updateFilters({ endDate: (e.currentTarget as HTMLInputElement).value })} />
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 pb-1.5 pl-1 text-[12px] text-ink-500 dark:text-ink-400">
          {refreshing ? <InlineRefreshing /> : initialLoading ? 'Loading…' : `${pagination.total} invoice${pagination.total === 1 ? '' : 's'}`}
        </div>
      </div>

      {/* Invoices Table */}
      <div className="card hidden lg:block">
        <div className="table-container">
          {initialLoading || (refreshing && invoices.length === 0) ? (
            <DataSectionLoading variant="table" columns={9} />
          ) : (
            <table className={`table transition-opacity ${refreshing ? 'opacity-60' : ''}`} aria-busy={refreshing || undefined}>
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Tenant / unit</th>
                  <th>Period</th>
                  <th>Due</th>
                  <th className="text-right">Rent</th>
                  <th className="text-right">Paid</th>
                  <th className="text-right">Outstanding</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((invoice) => (
                  <InlineActionRow
                    key={invoice.id}
                    rowId={invoice.id}
                    primaryAction={
                      canRemind(invoice) ? {
                        label: 'Remind',
                        icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>`,
                        onClick: () => openReminderModal(invoice),
                        className: 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20',
                      } : undefined
                    }
                    secondaryActions={[
                      {
                        label: 'View Details',
                        icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>`,
                        onClick: () => openDetailModal(invoice.id),
                      },
                      ...(canRemind(invoice) ? [] : [{
                        label: 'Record Payment',
                        icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>`,
                        onClick: () => {
                          setShowDetailModal(false);
                          window.location.href = `/payments?invoice=${invoice.id}`;
                        },
                      }]),
                    ]}
                    expandContent={canRemind(invoice) ? (onClose) => (
                      <ExpandableReminderForm
                        invoice={{
                          id: invoice.id,
                          tenant_name: invoice.tenant_name,
                          tenant_phone: '',
                          unit_number: invoice.unit_number,
                          building_name: invoice.building_name,
                          property_name: invoice.property_name,
                          outstanding_paisa: invoice.outstanding_paisa,
                          due_date: invoice.due_date,
                          status: invoice.status,
                        }}
                        reminderContext={{ phone: { valid: false, normalized: '', display: '', error: 'Load reminder to see phone' }, templates: { en: '', bn: '' } }}
                        onSend={async () => {}}
                        onCancel={onClose}
                      />
                    ) : invoice.outstanding_paisa > 0 ? (onClose) => (
                      <ExpandablePaymentForm
                        invoice={{
                          id: invoice.id,
                          tenant_name: invoice.tenant_name,
                          unit_number: invoice.unit_number,
                          building_name: invoice.building_name,
                          property_name: invoice.property_name,
                          outstanding_paisa: invoice.outstanding_paisa,
                          total_paisa: invoice.total_paisa,
                          paid_paisa: invoice.paid_paisa,
                          due_date: invoice.due_date,
                          status: invoice.status,
                        }}
                        onSubmit={async () => {}}
                        onCancel={onClose}
                      />
                    ) : undefined}
                    onMouseEnter={() => handleReminderMouseEnter(invoice.id)}
                  >
                    <td className="cell-mono">INV-{invoice.id.slice(0, 8).toUpperCase()}</td>
                    <td>
                      <div className="cell-primary">{invoice.tenant_name}</div>
                      <div className="cell-muted">{invoice.unit_number} · {invoice.property_name}</div>
                    </td>
                    <td className="whitespace-nowrap text-[12.5px] text-ink-500 dark:text-ink-400">
                      {formatDate(invoice.billing_period_start)} → {formatDate(invoice.billing_period_end)}
                    </td>
                    <td className="whitespace-nowrap text-[12.5px]">{formatDate(invoice.due_date)}</td>
                    <td className="money whitespace-nowrap text-right">{formatCurrency(invoice.total_paisa)}</td>
                    <td className="money whitespace-nowrap text-right text-emerald-700 dark:text-emerald-400">{formatCurrency(invoice.paid_paisa)}</td>
                    <td className={`money whitespace-nowrap text-right ${invoice.outstanding_paisa > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-ink-400'}`}>
                      {formatCurrency(invoice.outstanding_paisa)}
                    </td>
                    <td><span className={`badge ${getStatusBadge(invoice.status)}`}>{invoice.status}</span></td>
                  </InlineActionRow>
                ))}
                {invoices.length === 0 && !initialLoading && !refreshing && (
                  <tr>
                    <td colSpan={9} className="py-12">
                      <EmptyState
                        illustration={EmptyIllustrations.Invoices}
                        title="No invoices found"
                        description="Generate rent for active agreements to create invoices."
                        primaryAction={{ label: 'Generate Rent', onClick: () => setShowGenerateModal(true) }}
                        secondaryAction={{ label: 'View Agreements', onClick: () => window.location.href = '/agreements' }}
                      />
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
          itemLabel="invoices"
        />
      </div>

      {/* Mobile Card List */}
      <MobileCardList
        items={invoices}
        renderCard={(invoice) => (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="cell-mono">INV-{invoice.id.slice(0, 8).toUpperCase()}</span>
              <span className={`badge ${getStatusBadge(invoice.status)}`}>{invoice.status}</span>
            </div>
            <p className="font-medium">{invoice.tenant_name}</p>
            <p className="text-[12.5px] text-ink-500 dark:text-ink-400">{invoice.unit_number} · {invoice.property_name}</p>
            <p className="text-[12.5px] text-ink-500 dark:text-ink-400">{formatDate(invoice.billing_period_start)} - {formatDate(invoice.billing_period_end)}</p>
            <div className="grid grid-cols-3 gap-2">
              <div className="min-w-0">
                <span className="text-[11px] uppercase tracking-wide text-ink-400 dark:text-ink-500">Rent</span>
                <div className="money whitespace-nowrap text-[12.5px]">{formatCurrency(invoice.total_paisa)}</div>
              </div>
              <div className="min-w-0">
                <span className="text-[11px] uppercase tracking-wide text-ink-400 dark:text-ink-500">Paid</span>
                <div className="money whitespace-nowrap text-[12.5px] text-emerald-700 dark:text-emerald-400">{formatCurrency(invoice.paid_paisa)}</div>
              </div>
              <div className="min-w-0">
                <span className="text-[11px] uppercase tracking-wide text-ink-400 dark:text-ink-500">Outstanding</span>
                <div className={`money whitespace-nowrap text-[12.5px] ${invoice.outstanding_paisa > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-ink-400'}`}>{formatCurrency(invoice.outstanding_paisa)}</div>
              </div>
            </div>
          </div>
        )}
        primaryAction={(invoice) => {
          if (canRemind(invoice)) {
            return { content: (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
            ), ariaLabel: 'Send WhatsApp reminder', onClick: () => openReminderModal(invoice) };
          }
          return { content: (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
          ), ariaLabel: 'View details', onClick: () => openDetailModal(invoice.id) };
        }}
        secondaryActions={(invoice) => [
          {
            label: 'View Details',
            icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>`,
            onClick: () => openDetailModal(invoice.id),
          },
          ...(canRemind(invoice) ? [] : [{
            label: 'Record Payment',
            icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>`,
            onClick: () => { setShowDetailModal(false); window.location.href = `/payments?invoice=${invoice.id}`; },
          }]),
        ]}
        expandContent={(invoice, onClose) => canRemind(invoice) ? (
          <ExpandableReminderForm
            invoice={{
              id: invoice.id,
              tenant_name: invoice.tenant_name,
              tenant_phone: '',
              unit_number: invoice.unit_number,
              building_name: invoice.building_name,
              property_name: invoice.property_name,
              outstanding_paisa: invoice.outstanding_paisa,
              due_date: invoice.due_date,
              status: invoice.status,
            }}
            reminderContext={{ phone: { valid: false, normalized: '', display: '', error: 'Load reminder to see phone' }, templates: { en: '', bn: '' } }}
            onSend={async () => {}}
            onCancel={onClose}
          />
        ) : invoice.outstanding_paisa > 0 ? (
          <ExpandablePaymentForm
            invoice={{
              id: invoice.id,
              tenant_name: invoice.tenant_name,
              unit_number: invoice.unit_number,
              building_name: invoice.building_name,
              property_name: invoice.property_name,
              outstanding_paisa: invoice.outstanding_paisa,
              total_paisa: invoice.total_paisa,
              paid_paisa: invoice.paid_paisa,
              due_date: invoice.due_date,
              status: invoice.status,
            }}
            onSubmit={async () => {}}
            onCancel={onClose}
          />
        ) : null}
        emptyState={
          <EmptyState
            illustration={EmptyIllustrations.Invoices}
            title="No invoices found"
            description="Generate rent for active agreements to create invoices."
            primaryAction={{ label: 'Generate Rent', onClick: () => setShowGenerateModal(true) }}
            secondaryAction={{ label: 'View Agreements', onClick: () => window.location.href = '/agreements' }}
          />
        }
        loading={initialLoading}
        refreshing={refreshing}
        getKey={(invoice) => invoice.id}
      />

      <InlinePagination
        page={pagination.page}
        pageSize={pagination.pageSize}
        total={pagination.total}
        totalPages={pagination.totalPages}
        onPageChange={setPage}
        busy={refreshing}
        itemLabel="invoices"
        className="card lg:hidden"
      />

      {/* Invoice Detail Modal */}
      <Modal isOpen={showDetailModal} onClose={() => setShowDetailModal(false)} title="Invoice Details" size="lg">
        {detailLoading ? (
          <div className="flex justify-center py-12"><PageSkeleton variant="default" /></div>
        ) : detailData ? (
          <div className="space-y-5">
            <div className="p-4 bg-gray-50 dark:bg-gray-900/40 rounded-lg grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div><span className="text-gray-500 dark:text-gray-400">Tenant:</span> <strong>{detailData.invoice.tenant_name}</strong></div>
              <div><span className="text-gray-500 dark:text-gray-400">Unit:</span> <strong>{detailData.invoice.unit_number} · {detailData.invoice.building_name}</strong></div>
              <div><span className="text-gray-500 dark:text-gray-400">Property:</span> {detailData.invoice.property_name}</div>
              <div><span className="text-gray-500 dark:text-gray-400">Status:</span> <span className={`badge ${getStatusBadge(detailData.invoice.status)}`}>{detailData.invoice.status}</span></div>
              <div><span className="text-gray-500 dark:text-gray-400">Billing Period:</span> {formatDate(detailData.invoice.billing_period_start)} to {formatDate(detailData.invoice.billing_period_end)}</div>
              <div><span className="text-gray-500 dark:text-gray-400">Due Date:</span> {formatDate(detailData.invoice.due_date)}</div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-lg border border-gray-200 dark:border-gray-700">
                <p className="text-xs text-gray-500 dark:text-gray-400">Total Billed</p>
                <p className="text-base font-bold money mt-1">{formatCurrency(detailData.invoice.total_paisa)}</p>
              </div>
              <div className="p-3 rounded-lg border border-gray-200 dark:border-gray-700">
                <p className="text-xs text-gray-500 dark:text-gray-400">Posted Paid</p>
                <p className="text-base font-bold money text-green-600 dark:text-green-400 mt-1">{formatCurrency(detailData.invoice.paid_paisa)}</p>
              </div>
              <div className="p-3 rounded-lg border border-gray-200 dark:border-gray-700">
                <p className="text-xs text-gray-500 dark:text-gray-400">Outstanding</p>
                <p className={`text-base font-bold money mt-1 ${detailData.invoice.outstanding_paisa > 0 ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`}>
                  {formatCurrency(detailData.invoice.outstanding_paisa)}
                </p>
              </div>
            </div>

            <div>
              <h4 className="font-medium text-sm mb-2">Payment History ({detailData.payments.length})</h4>
              {detailData.payments.length > 0 ? (
                <div className="space-y-2 max-h-44 overflow-y-auto">
                  {detailData.payments.map((p: any) => (
                    <div key={p.id} className="flex items-center justify-between p-2.5 rounded bg-gray-50 dark:bg-gray-900/40 text-sm">
                      <div>
                        <span className="font-medium money">{formatCurrency(p.amount_paisa)}</span>
                        <span className="text-gray-500 dark:text-gray-400 ml-2">via {p.payment_method} · {formatDateTime(p.paid_at)}</span>
                      </div>
                      <span className={`badge ${p.status === 'posted' ? 'badge-success' : 'badge-danger'}`}>{p.status}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-500 dark:text-gray-400">No payments recorded against this invoice yet.</p>
              )}
            </div>

            <div className="flex flex-wrap justify-between gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
              <div>
                {detailData.invoice.status !== 'void' && detailData.invoice.paid_paisa === 0 && (
                  <button
                    type="button"
                    onClick={() => setShowVoidConfirm(detailData.invoice.id)}
                    className="btn-danger text-sm"
                  >
                    Void Invoice
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                {canRemind(detailData.invoice) && (
                  <button
                    type="button"
                    onClick={() => {
                      const inv = detailData.invoice;
                      setShowDetailModal(false);
                      openReminderModal(inv);
                    }}
                    className="btn-primary bg-green-600 hover:bg-green-700 text-sm"
                  >
                    Remind via WhatsApp
                  </button>
                )}
                <button type="button" onClick={() => setShowDetailModal(false)} className="btn-secondary text-sm">Close</button>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Generate Modal */}
      <Modal isOpen={showGenerateModal} onClose={() => setShowGenerateModal(false)} title="Generate Monthly Rent Invoices" size="lg">
        <FormSection title="Billing Period">
          <FormGrid columns={2}>
            <FormField label="Billing Period Start" required hint="First day of the billing month">
              <Input
                id="billingPeriodStart"
                type="date"
                value={generateForm.billingPeriodStart}
                onChange={(e: Event) => setGenerateForm({ ...generateForm, billingPeriodStart: (e.currentTarget as HTMLInputElement).value })}
                required
              />
            </FormField>
            <FormField label="Billing Period End" required hint="Last day of the billing month">
              <Input
                id="billingPeriodEnd"
                type="date"
                value={generateForm.billingPeriodEnd}
                onChange={(e: Event) => setGenerateForm({ ...generateForm, billingPeriodEnd: (e.currentTarget as HTMLInputElement).value })}
                required
              />
            </FormField>
          </FormGrid>
        </FormSection>

        <FormSection title="Select Agreements">
          <FormField label="Active Agreements" required>
            <div className="max-h-60 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-lg p-2 space-y-2">
              {agreements.map((agreement) => (
                <label key={agreement.id} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={generateForm.agreementIds.includes(agreement.id)}
                    onChange={(e: Event) => setGenerateForm(prev => ({
                      ...prev,
                      agreementIds: (e.currentTarget as HTMLInputElement).checked
                        ? [...prev.agreementIds, agreement.id]
                        : prev.agreementIds.filter(id => id !== agreement.id)
                    }))}
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                  />
                  <span className="text-sm">{agreement.tenant_name} - {agreement.unit_number}</span>
                </label>
              ))}
              {agreements.length === 0 && (
                <p className="text-sm text-gray-500 dark:text-gray-400">No active agreements available</p>
              )}
            </div>
          </FormField>
        </FormSection>

        {previewData.length > 0 && (
          <FormSection title="Preview">
            <div className="max-h-40 overflow-y-auto space-y-1 text-sm">
              {previewData.map((item, i) => (
                <div key={i} className="flex items-center justify-between p-2 bg-gray-50 dark:bg-gray-800 rounded">
                  <span>{item.tenantName} - {item.unitNumber}</span>
                  <span className="font-medium money">{formatCurrency(item.totalPaisa)}</span>
                  {item.wouldDuplicate && <span className="badge badge-warning text-xs">Duplicate</span>}
                </div>
              ))}
            </div>
          </FormSection>
        )}

        <FormActions>
          <button type="button" onClick={() => setShowGenerateModal(false)} className="btn-secondary">Cancel</button>
          <button type="button" onClick={handlePreview} className="btn-secondary">Preview</button>
          <button type="button" onClick={handleGenerate} className="btn-primary" disabled={generating || generateForm.agreementIds.length === 0}>
            {generating ? 'Generating...' : 'Generate Invoices'}
          </button>
        </FormActions>
      </Modal>

      {/* Reminder Modal */}
      <Modal isOpen={showReminderModal} onClose={() => setShowReminderModal(false)} title="Send WhatsApp Reminder" size="lg">
        {reminderLoading ? (
          <div className="flex justify-center py-12"><PageSkeleton variant="default" /></div>
        ) : reminderContext && reminderInvoice ? (
          <div className="space-y-4">
            <FormSection title="Invoice Details">
              <FormGrid columns={2}>
                <FormField label="Tenant">
                  <p className="text-gray-900 dark:text-white">{reminderContext.invoice.tenantName}</p>
                </FormField>
                <FormField label="Unit">
                  <p className="text-gray-900 dark:text-white">{reminderContext.invoice.unitNumber} · {reminderContext.invoice.buildingName}</p>
                </FormField>
                <FormField label="Property">
                  <p className="text-gray-900 dark:text-white">{reminderContext.invoice.propertyName}</p>
                </FormField>
                <FormField label="Due Date">
                  <p className="text-gray-900 dark:text-white">{formatDate(reminderContext.invoice.dueDate)}</p>
                </FormField>
                <FormField label="Outstanding">
                  <p className="text-red-600 dark:text-red-400 font-semibold money">{formatCurrency(reminderContext.invoice.outstandingPaisa)}</p>
                </FormField>
                <FormField label="Organization">
                  <p className="text-gray-900 dark:text-white">{reminderContext.invoice.organizationName}</p>
                </FormField>
              </FormGrid>
            </FormSection>

            <div className={`p-4 rounded-lg ${reminderContext.phone.valid ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800' : 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800'}`}>
              <div className="flex items-center gap-2">
                <span className={reminderContext.phone.valid ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}>
                  {reminderContext.phone.valid ? '✓' : '✗'}
                </span>
                <span className="font-medium">
                  {reminderContext.phone.valid ? 'Valid WhatsApp number' : 'Invalid phone number'}
                </span>
              </div>
              <p className="text-sm mt-1 text-gray-600 dark:text-gray-400">
                {reminderContext.phone.valid
                  ? `WhatsApp: ${reminderContext.phone.display} (normalized: ${reminderContext.phone.normalized})`
                  : reminderContext.phone.error}
              </p>
            </div>

            <FormSection title="Message Template">
              <FormField label="Language Template">
                <RadioGroup
                  name="language"
                  value={reminderForm.language}
                  onChange={handleLanguageChange}
                  options={[
                    { value: 'en', label: 'English' },
                    { value: 'bn', label: 'বাংলা' },
                  ]}
                />
              </FormField>

              <FormField label="Message Preview (editable before opening WhatsApp)">
                <Textarea
                  id="reminderMessageText"
                  className="font-mono text-sm"
                  rows={8}
                  value={reminderForm.messageText}
                  onChange={(e: Event) => {
                    setBlockedWhatsappUrl(null);
                    setReminderForm({ ...reminderForm, messageText: (e.currentTarget as HTMLTextAreaElement).value });
                  }}
                  placeholder="Edit reminder message..."
                />
              </FormField>
            </FormSection>

            {blockedWhatsappUrl && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-sm space-y-2">
                <p className="font-medium text-amber-800 dark:text-amber-300">
                  Browser blocked the popup. No reminder has been logged yet.
                </p>
                <a
                  href={blockedWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-medium"
                >
                  Open WhatsApp Directly
                </a>
              </div>
            )}

            <div className="p-3 bg-gray-100 dark:bg-gray-800 rounded-lg border border-dashed border-gray-300 dark:border-gray-600">
              <div className="flex items-center justify-between text-sm text-gray-600 dark:text-gray-400">
                <span>SMS Channel</span>
                <span className="badge badge-gray">Coming Soon</span>
              </div>
            </div>

            {reminderContext.history && reminderContext.history.length > 0 && (
              <FormSection title="Reminder History">
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {reminderContext.history.map((h: any) => (
                    <div key={h.id} className="p-2.5 bg-gray-50 dark:bg-gray-900/40 rounded text-sm">
                      <div className="flex justify-between items-center">
                        <span className="badge badge-info">{h.status} · {h.language === 'bn' ? 'বাংলা' : 'English'}</span>
                        <span className="text-xs text-gray-500 dark:text-gray-400">{formatDateTime(h.created_at)}</span>
                      </div>
                      <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">Initiated by: {h.initiated_by_name}</div>
                      <div className="text-gray-500 dark:text-gray-400 font-mono text-xs mt-1 whitespace-pre-wrap">{h.message_text}</div>
                    </div>
                  ))}
                </div>
              </FormSection>
            )}

            <FormActions>
              <button type="button" onClick={() => setShowReminderModal(false)} className="btn-secondary" disabled={sendingReminder}>Cancel</button>
              <button
                type="button"
                onClick={handleSendReminder}
                className="btn-primary bg-green-600 hover:bg-green-700"
                disabled={sendingReminder || !reminderContext.phone.valid || !reminderForm.messageText.trim()}
              >
                {sendingReminder ? 'Logging WhatsApp...' : 'Open WhatsApp'}
              </button>
            </FormActions>
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">Failed to load reminder context</div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={!!showVoidConfirm}
        onClose={() => setShowVoidConfirm(null)}
        onConfirm={() => handleVoidInvoice(showVoidConfirm!)}
        title="Void Invoice"
        message="Void this invoice? Void invoices are excluded from active receivables and cannot accept payments."
        confirmText="Void Invoice"
        confirmClass="btn-danger"
      />
    </div>
  );
}

function getStatusBadge(status: string) {
  switch (status) {
    case 'paid': return 'badge-success';
    case 'partial': return 'badge-warning';
    case 'overdue': return 'badge-danger';
    case 'void': return 'badge-gray';
    case 'issued': return 'badge-info';
    case 'draft': return 'badge-gray';
    default: return 'badge-gray';
  }
}

function DocumentPlusIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v6m0 0H9m3-3l3 3-3 3" /></svg>;
}

function EyeIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>;
}

function MessageIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>;
}
