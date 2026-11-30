import { useState, useRef, useEffect } from 'preact/hooks';
import { ComponentChildren } from 'preact';
import { showToast } from './Toaster';
import { formatCurrency } from '../../shared/utils';

interface InlineActionRowProps {
  /** Unique row identifier */
  rowId: string;
  /** Children to render in the row */
  children: ComponentChildren;
  /** Primary action (shown as button) */
  primaryAction?: {
    label: string;
    icon?: string;
    onClick: (rowId: string) => void;
    className?: string;
    disabled?: boolean;
  };
  /** Secondary actions (shown in dropdown menu) */
  secondaryActions?: Array<{
    label: string;
    icon?: string;
    onClick: (rowId: string) => void;
    className?: string;
    danger?: boolean;
  }>;
  /** Expandable content (shown when row is expanded) */
  expandContent?: (onClose: () => void) => ComponentChildren;
  /** Row hover highlight */
  highlight?: boolean;
}

export function InlineActionRow({
  rowId,
  children,
  primaryAction,
  secondaryActions,
  expandContent,
  highlight = true,
}: InlineActionRowProps) {
  const [expanded, setExpanded] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLTableRowElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownOpen && dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [dropdownOpen]);

  const toggleExpand = () => {
    if (expandContent) {
      setExpanded((prev) => !prev);
      setDropdownOpen(false);
    }
  };

  const handlePrimaryClick = () => {
    if (primaryAction && !primaryAction.disabled) {
      primaryAction.onClick(rowId);
    }
  };

  const handleSecondaryClick = (action: NonNullable<typeof secondaryActions>[number]) => {
    action.onClick(rowId);
    setDropdownOpen(false);
  };

  return (
    <>
      <tr
        ref={rowRef}
        className={`
          transition-colors duration-150
          ${highlight ? 'hover:bg-gray-50 dark:hover:bg-gray-700/50' : ''}
          ${expanded ? 'bg-primary-50/50 dark:bg-primary-900/10' : ''}
        `}
      >
        {children}
        <td className="px-4 py-3 border-b border-gray-100 dark:border-gray-800 whitespace-nowrap">
          <div className="flex items-center gap-1">
            {primaryAction && (
              <button
                type="button"
                onClick={handlePrimaryClick}
                disabled={primaryAction.disabled}
                className={`
                  p-1.5 rounded-lg text-sm font-medium transition-colors
                  ${primaryAction.className || 'bg-primary-600 text-white hover:bg-primary-700'}
                  ${primaryAction.disabled ? 'opacity-50 cursor-not-allowed' : ''}
                `}
                aria-label={primaryAction.label}
              >
                {primaryAction.icon && <span className="w-4 h-4 mr-1" dangerouslySetInnerHTML={{ __html: primaryAction.icon }} />}
                {primaryAction.label}
              </button>
            )}
            {secondaryActions && secondaryActions.length > 0 && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setDropdownOpen((prev) => !prev)}
                  className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                  aria-label="More actions"
                  aria-expanded={dropdownOpen}
                >
                  <MoreIcon className="w-4 h-4" />
                </button>
                {dropdownOpen && (
                  <div
                    ref={dropdownRef}
                    className="absolute right-0 top-full mt-1 z-20 min-w-[160px] bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 py-1"
                    role="menu"
                  >
                    {secondaryActions.map((action, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleSecondaryClick(action)}
                        className={`
                          w-full px-3 py-2 text-left text-sm transition-colors
                          ${action.danger ? 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20' : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'}
                          ${action.className || ''}
                        `}
                        role="menuitem"
                      >
                        {action.icon && <span className="w-4 h-4 mr-2 inline-block" dangerouslySetInnerHTML={{ __html: action.icon }} />}
                        {action.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </td>
      </tr>

      {expanded && expandContent && (
        <tr className="bg-primary-50/50 dark:bg-primary-900/10">
          <td colSpan={99} className="px-4 py-4 border-b border-gray-100 dark:border-gray-800">
            <div className="animate-slide-down">
              {expandContent(() => setExpanded(false))}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

interface ExpandablePaymentFormProps {
  invoice: {
    id: string;
    tenant_name: string;
    unit_number: string;
    building_name: string;
    property_name: string;
    outstanding_paisa: number;
    total_paisa: number;
    paid_paisa: number;
    due_date: string;
    status: string;
  };
  onSubmit: (data: { amountPaisa: number; paymentMethod: string; transactionReference: string; paidAt: string }) => Promise<void>;
  onCancel: () => void;
  submitting?: boolean;
}

export function ExpandablePaymentForm({ invoice, onSubmit, onCancel, submitting }: ExpandablePaymentFormProps) {
  const [amount, setAmount] = useState(invoice.outstanding_paisa / 100);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [transactionReference, setTransactionReference] = useState('');
  const [paidAt, setPaidAt] = useState(new Date().toISOString().split('T')[0]);
  const [error, setError] = useState('');

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    setError('');

    if (amount <= 0) {
      setError('Amount must be greater than 0');
      return;
    }
    if (amount * 100 > invoice.outstanding_paisa) {
      setError(`Amount cannot exceed outstanding (${formatCurrency(invoice.outstanding_paisa)})`);
      return;
    }

    try {
      await onSubmit({
        amountPaisa: Math.round(amount * 100),
        paymentMethod,
        transactionReference,
        paidAt,
      });
    } catch (err: any) {
      setError(err.message || 'Failed to record payment');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-4 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 space-y-4">
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="font-medium text-gray-900 dark:text-white">Record Payment</p>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {invoice.tenant_name} · Unit {invoice.unit_number} · {invoice.property_name}
          </p>
        </div>
        <span className="text-lg font-bold text-red-600 dark:text-red-400">
          Outstanding: {formatCurrency(invoice.outstanding_paisa)}
        </span>
      </div>

      {error && (
        <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-600 dark:text-red-400 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="form-label">Amount (৳) *</label>
          <input
            type="number"
            className="form-input"
            value={amount}
            onChange={(e) => setAmount(parseFloat(e.currentTarget.value) || 0)}
            placeholder={String(invoice.outstanding_paisa / 100)}
            min="1"
            max={invoice.outstanding_paisa / 100}
            step="1"
            required
          />
        </div>
        <div>
          <label className="form-label">Payment Method *</label>
          <select className="form-select" value={paymentMethod} onChange={(e) => setPaymentMethod(e.currentTarget.value)} required>
            <option value="cash">Cash</option>
            <option value="bank">Bank Transfer</option>
            <option value="bkash">bKash</option>
            <option value="nagad">Nagad</option>
            <option value="other">Other</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="form-label">Transaction Reference</label>
          <input
            type="text"
            className="form-input"
            value={transactionReference}
            onChange={(e) => setTransactionReference(e.currentTarget.value)}
            placeholder="TXN123456"
          />
        </div>
        <div>
          <label className="form-label">Payment Date *</label>
          <input
            type="date"
            className="form-input"
            value={paidAt}
            onChange={(e) => setPaidAt(e.currentTarget.value)}
            required
          />
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
        <button type="button" onClick={onCancel} className="btn-secondary">Cancel</button>
        <button type="submit" className="btn-primary" disabled={submitting}>
          {submitting ? 'Recording...' : 'Record Payment'}
        </button>
      </div>
    </form>
  );
}

interface ExpandableReminderFormProps {
  invoice: {
    id: string;
    tenant_name: string;
    tenant_phone: string;
    unit_number: string;
    building_name: string;
    property_name: string;
    outstanding_paisa: number;
    due_date: string;
    status: string;
  };
  reminderContext: {
    phone: { valid: boolean; normalized: string; display: string; error?: string };
    templates: { en: string; bn: string };
    history?: any[];
  };
  onSend: (data: { language: 'en' | 'bn'; messageText: string }) => Promise<void>;
  onCancel: () => void;
  sending?: boolean;
}

export function ExpandableReminderForm({ invoice, reminderContext, onSend, onCancel, sending }: ExpandableReminderFormProps) {
  const [language, setLanguage] = useState<'en' | 'bn'>('en');
  const [messageText, setMessageText] = useState(reminderContext.templates.en);
  const [error, setError] = useState('');

  const handleLanguageChange = (lang: 'en' | 'bn') => {
    setLanguage(lang);
    setMessageText(reminderContext.templates[lang]);
  };

  const handleSend = async (e: Event) => {
    e.preventDefault();
    setError('');

    if (!reminderContext.phone.valid) {
      setError('Invalid phone number');
      return;
    }
    if (!messageText.trim()) {
      setError('Message cannot be empty');
      return;
    }

    try {
      await onSend({ language, messageText: messageText.trim() });
    } catch (err: any) {
      setError(err.message || 'Failed to send reminder');
    }
  };

  return (
    <form onSubmit={handleSend} className="p-4 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 space-y-4">
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="font-medium text-gray-900 dark:text-white">WhatsApp Reminder</p>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {invoice.tenant_name} · Unit {invoice.unit_number} · {invoice.property_name}
          </p>
        </div>
        <span className="text-lg font-bold text-red-600 dark:text-red-400">
          Outstanding: {formatCurrency(invoice.outstanding_paisa)}
        </span>
      </div>

      <div className={`p-3 rounded-lg ${reminderContext.phone.valid ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800' : 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800'}`}>
        <div className="flex items-center gap-2">
          <span className={reminderContext.phone.valid ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}>
            {reminderContext.phone.valid ? '✓' : '✗'}
          </span>
          <span className="font-medium text-sm">
            {reminderContext.phone.valid ? 'Valid WhatsApp number' : 'Invalid phone number'}
          </span>
        </div>
        <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
          {reminderContext.phone.valid
            ? `WhatsApp: ${reminderContext.phone.display} (normalized: ${reminderContext.phone.normalized})`
            : reminderContext.phone.error}
        </p>
      </div>

      {error && (
        <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-600 dark:text-red-400 text-sm">
          {error}
        </div>
      )}

      <div>
        <label className="form-label">Language Template</label>
        <div className="flex gap-4">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="reminder-language"
              value="en"
              checked={language === 'en'}
              onChange={() => handleLanguageChange('en')}
              className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
            />
            English
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="reminder-language"
              value="bn"
              checked={language === 'bn'}
              onChange={() => handleLanguageChange('bn')}
              className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
            />
            বাংলা
          </label>
        </div>
      </div>

      <div>
        <label className="form-label">Message Preview (editable)</label>
        <textarea
          className="form-textarea font-mono text-sm"
          rows={6}
          value={messageText}
          onChange={(e) => setMessageText(e.currentTarget.value)}
          placeholder="Edit reminder message..."
        />
      </div>

      {reminderContext.history && reminderContext.history.length > 0 && (
        <details className="border-t border-gray-200 dark:border-gray-700 pt-4">
          <summary className="font-medium text-sm text-gray-700 dark:text-gray-300 cursor-pointer">Reminder History</summary>
          <div className="space-y-2 max-h-40 overflow-y-auto mt-2">
            {reminderContext.history.map((h: any) => (
              <div key={h.id} className="p-2.5 bg-gray-50 dark:bg-gray-900/40 rounded text-xs">
                <div className="flex justify-between items-center">
                  <span className="badge badge-info">{h.status} · {h.language === 'bn' ? 'বাংলা' : 'English'}</span>
                  <span className="text-xs text-gray-500 dark:text-gray-400">{h.created_at}</span>
                </div>
                <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">By: {h.initiated_by_name}</div>
                <div className="text-gray-500 dark:text-gray-400 font-mono text-xs mt-1 whitespace-pre-wrap">{h.message_text}</div>
              </div>
            ))}
          </div>
        </details>
      )}

      <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
        <button type="button" onClick={onCancel} className="btn-secondary">Cancel</button>
        <button
          type="submit"
          className="btn-primary bg-green-600 hover:bg-green-700"
          disabled={sending || !reminderContext.phone.valid || !messageText.trim()}
        >
          {sending ? 'Opening WhatsApp...' : 'Open WhatsApp'}
        </button>
      </div>
    </form>
  );
}

function MoreIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" /></svg>;
}