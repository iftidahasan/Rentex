import { useState, useEffect } from 'preact/hooks';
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
import { LoadingSpinner } from '../components/LoadingSpinner';
import { showToast } from '../components/Toaster';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';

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

export function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [agreements, setAgreements] = useState<Agreement[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [filters, setFilters] = useState({ status: '', agreementId: '', tenantId: '', startDate: '', endDate: '' });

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

  const loadData = async () => {
    try {
      setLoading(true);
      const [invoicesRes, agreementsRes] = await Promise.all([
        invoiceApi.list(filters),
        agreementApi.list({ status: 'active' }),
      ]);
      if (invoicesRes.success) setInvoices(invoicesRes.data.invoices);
      if (agreementsRes.success) setAgreements(agreementsRes.data.agreements);
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to load data', message: error.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filters.status, filters.agreementId, filters.tenantId, filters.startDate, filters.endDate]);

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
        loadData();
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
        loadData();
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

  const handleLanguageChange = (lang: 'en' | 'bn') => {
    if (!reminderContext?.templates) return;
    setBlockedWhatsappUrl(null);
    setReminderForm({
      language: lang,
      messageText: reminderContext.templates[lang] || reminderForm.messageText,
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

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div className="page-header flex flex-col sm:flex-row sm:items-center gap-4">
        <h1 className="page-title">Rent Invoices</h1>
        <div className="flex gap-2">
          <button type="button" onClick={openGenerateModal} className="btn-primary">
            <DocumentPlusIcon className="w-5 h-5 mr-2" /> Generate Rent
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
              <option value="draft">Draft</option>
              <option value="issued">Issued</option>
              <option value="paid">Paid</option>
              <option value="partial">Partial</option>
              <option value="overdue">Overdue</option>
              <option value="void">Void</option>
            </select>
          </div>
          <div className="form-group mb-0">
            <label htmlFor="startDate" className="label">From</label>
            <input id="startDate" type="date" className="input" value={filters.startDate} onChange={(e: Event) => setFilters({ ...filters, startDate: (e.currentTarget as HTMLInputElement).value })} />
          </div>
          <div className="form-group mb-0">
            <label htmlFor="endDate" className="label">To</label>
            <input id="endDate" type="date" className="input" value={filters.endDate} onChange={(e: Event) => setFilters({ ...filters, endDate: (e.currentTarget as HTMLInputElement).value })} />
          </div>
        </div>
      </div>

      {/* Invoices Table */}
      <div className="card">
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Tenant / Unit</th>
                <th>Period</th>
                <th>Due Date</th>
                <th>Rent</th>
                <th>Paid</th>
                <th>Outstanding</th>
                <th>Status</th>
                <th className="w-20">Actions</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((invoice) => (
                <tr key={invoice.id}>
                  <td className="font-mono text-sm">{invoice.id.slice(0, 8)}...</td>
                  <td>
                    <div className="font-medium">{invoice.tenant_name}</div>
                    <div className="text-sm text-gray-500 dark:text-gray-400">{invoice.unit_number} · {invoice.property_name}</div>
                  </td>
                  <td>{formatDate(invoice.billing_period_start)} - {formatDate(invoice.billing_period_end)}</td>
                  <td>{formatDate(invoice.due_date)}</td>
                  <td className="money">{formatCurrency(invoice.total_paisa)}</td>
                  <td className="money">{formatCurrency(invoice.paid_paisa)}</td>
                  <td className={`money ${invoice.outstanding_paisa > 0 ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`}>
                    {formatCurrency(invoice.outstanding_paisa)}
                  </td>
                  <td><span className={`badge ${getStatusBadge(invoice.status)}`}>{invoice.status}</span></td>
                  <td>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => openDetailModal(invoice.id)} className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="View invoice details" title="View details">
                        <EyeIcon className="w-4 h-4 text-gray-500" />
                      </button>
                      {canRemind(invoice) && (
                        <button
                          type="button"
                          onClick={() => openReminderModal(invoice)}
                          className="p-1.5 rounded hover:bg-green-100 dark:hover:bg-green-900/30 text-green-600 dark:text-green-400"
                          aria-label="Send WhatsApp reminder"
                          title="Remind via WhatsApp"
                          disabled={reminderLoading}
                        >
                          <MessageIcon className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {invoices.length === 0 && (
                <tr>
                  <td colSpan={9} className="text-center py-12 text-gray-500 dark:text-gray-400">
                    No invoices found. Click "Generate Rent" to create invoices.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invoice Detail Modal */}
      <Modal isOpen={showDetailModal} onClose={() => setShowDetailModal(false)} title="Invoice Details" size="lg">
        {detailLoading ? (
          <div className="flex justify-center py-12"><LoadingSpinner /></div>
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
        <div className="space-y-4">
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="billingPeriodStart" className="label">Billing Period Start *</label>
              <input id="billingPeriodStart" type="date" className="input" value={generateForm.billingPeriodStart} onChange={(e: Event) => setGenerateForm({ ...generateForm, billingPeriodStart: (e.currentTarget as HTMLInputElement).value })} required />
            </div>
            <div className="form-group">
              <label htmlFor="billingPeriodEnd" className="label">Billing Period End *</label>
              <input id="billingPeriodEnd" type="date" className="input" value={generateForm.billingPeriodEnd} onChange={(e: Event) => setGenerateForm({ ...generateForm, billingPeriodEnd: (e.currentTarget as HTMLInputElement).value })} required />
            </div>
          </div>
          <div className="form-group">
            <label className="label">Select Agreements *</label>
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
          </div>
          {previewData.length > 0 && (
            <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
              <h4 className="font-medium mb-2">Preview</h4>
              <div className="max-h-40 overflow-y-auto space-y-1 text-sm">
                {previewData.map((item, i) => (
                  <div key={i} className="flex items-center justify-between p-2 bg-gray-50 dark:bg-gray-800 rounded">
                    <span>{item.tenantName} - {item.unitNumber}</span>
                    <span className="font-medium money">{formatCurrency(item.totalPaisa)}</span>
                    {item.wouldDuplicate && <span className="badge badge-warning text-xs">Duplicate</span>}
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="flex justify-end gap-3 pt-4">
            <button type="button" onClick={() => setShowGenerateModal(false)} className="btn-secondary">Cancel</button>
            <button type="button" onClick={handlePreview} className="btn-secondary">Preview</button>
            <button type="button" onClick={handleGenerate} className="btn-primary" disabled={generating || generateForm.agreementIds.length === 0}>
              {generating ? 'Generating...' : 'Generate Invoices'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Reminder Modal */}
      <Modal isOpen={showReminderModal} onClose={() => setShowReminderModal(false)} title="Send WhatsApp Reminder" size="lg">
        {reminderLoading ? (
          <div className="flex justify-center py-12"><LoadingSpinner /></div>
        ) : reminderContext && reminderInvoice ? (
          <div className="space-y-4">
            <div className="p-4 bg-gray-50 dark:bg-gray-900/40 rounded-lg">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div><span className="font-medium">Tenant:</span> {reminderContext.invoice.tenantName}</div>
                <div><span className="font-medium">Unit:</span> {reminderContext.invoice.unitNumber} · {reminderContext.invoice.buildingName}</div>
                <div><span className="font-medium">Property:</span> {reminderContext.invoice.propertyName}</div>
                <div><span className="font-medium">Due Date:</span> {formatDate(reminderContext.invoice.dueDate)}</div>
                <div><span className="font-medium">Outstanding:</span> <span className="text-red-600 dark:text-red-400 font-semibold money">{formatCurrency(reminderContext.invoice.outstandingPaisa)}</span></div>
                <div><span className="font-medium">Org:</span> {reminderContext.invoice.organizationName}</div>
              </div>
            </div>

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

            <div className="form-group">
              <label className="label">Language Template</label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="language"
                    value="en"
                    checked={reminderForm.language === 'en'}
                    onChange={() => handleLanguageChange('en')}
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                  />
                  English
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="language"
                    value="bn"
                    checked={reminderForm.language === 'bn'}
                    onChange={() => handleLanguageChange('bn')}
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                  />
                  বাংলা
                </label>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="reminderMessageText" className="label">Message Preview (editable before opening WhatsApp)</label>
              <textarea
                id="reminderMessageText"
                className="input font-mono text-sm"
                rows={8}
                value={reminderForm.messageText}
                onChange={(e: Event) => {
                  setBlockedWhatsappUrl(null);
                  setReminderForm({ ...reminderForm, messageText: (e.currentTarget as HTMLTextAreaElement).value });
                }}
                placeholder="Edit reminder message..."
              />
            </div>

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
              <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
                <h4 className="font-medium mb-2">Reminder History</h4>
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
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4">
              <button type="button" onClick={() => setShowReminderModal(false)} className="btn-secondary" disabled={sendingReminder}>Cancel</button>
              <button
                type="button"
                onClick={handleSendReminder}
                className="btn-primary bg-green-600 hover:bg-green-700"
                disabled={sendingReminder || !reminderContext.phone.valid || !reminderForm.messageText.trim()}
              >
                {sendingReminder ? 'Logging WhatsApp...' : 'Open WhatsApp'}
              </button>
            </div>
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
