import { useState, useRef, useEffect } from 'preact/hooks';
import { ComponentChildren } from 'preact';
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
  /** Called when mouse enters the row (for pre-fetching) */
  onMouseEnter?: () => void;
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
  const [menuPos, setMenuPos] = useState<{ top?: number; bottom?: number; right: number }>({ top: 0, right: 0 });
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const rowRef = useRef<HTMLTableRowElement>(null);
  const menuItemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (!dropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(target) &&
        (!triggerRef.current || !triggerRef.current.contains(target))
      ) {
        setDropdownOpen(false);
        setFocusedIndex(-1);
      }
    };
    const handleScrollOrResize = () => {
      setDropdownOpen(false);
      setFocusedIndex(-1);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [dropdownOpen]);

  useEffect(() => {
    if (dropdownOpen && focusedIndex >= 0 && menuItemRefs.current[focusedIndex]) {
      menuItemRefs.current[focusedIndex]?.focus();
    }
  }, [dropdownOpen, focusedIndex]);

  const handleDropdownKeyDown = (e: KeyboardEvent) => {
    const items = secondaryActions || [];
    if (!dropdownOpen) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setFocusedIndex(prev => (prev + 1) % items.length);
        break;
      case 'ArrowUp':
        e.preventDefault();
        setFocusedIndex(prev => (prev - 1 + items.length) % items.length);
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (focusedIndex >= 0 && items[focusedIndex]) {
          handleSecondaryClick(items[focusedIndex]);
        }
        break;
      case 'Escape':
      case 'Tab':
        e.preventDefault();
        setDropdownOpen(false);
        setFocusedIndex(-1);
        break;
      case 'Home':
        e.preventDefault();
        setFocusedIndex(0);
        break;
      case 'End':
        e.preventDefault();
        setFocusedIndex(items.length - 1);
        break;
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
    setFocusedIndex(-1);
  };

  const handleDropdownToggle = () => {
    if (dropdownOpen) {
      setDropdownOpen(false);
      setFocusedIndex(-1);
      return;
    }
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const estimatedMenuHeight = Math.max(120, (secondaryActions?.length || 1) * 38 + 12);
      if (spaceBelow < estimatedMenuHeight && rect.top > estimatedMenuHeight) {
        setMenuPos({ bottom: window.innerHeight - rect.top + 4, right: Math.max(8, window.innerWidth - rect.right) });
      } else {
        setMenuPos({ top: rect.bottom + 4, right: Math.max(8, window.innerWidth - rect.right) });
      }
    }
    setDropdownOpen(true);
    setFocusedIndex(-1);
  };

  return (
    <>
      <tr
        ref={rowRef}
        className={`
          transition-colors duration-150
          ${highlight ? 'hover:bg-ink-50/80 dark:hover:bg-ink-800/40' : ''}
          ${expanded ? 'bg-brand-50/50 dark:bg-brand-500/10' : ''}
        `}
      >
        {children}
        <td className="whitespace-nowrap px-4 py-3">
          <div className="flex items-center justify-end gap-1">
            {primaryAction && (
              <button
                type="button"
                onClick={handlePrimaryClick}
                disabled={primaryAction.disabled}
                className={`
                  inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12px] font-medium transition-colors
                  ${primaryAction.className || 'bg-brand-700 text-white hover:bg-brand-800'}
                  ${primaryAction.disabled ? 'cursor-not-allowed opacity-50' : ''}
                `}
                aria-label={primaryAction.label}
              >
                {primaryAction.icon && (
                  <span
                    className="flex h-3.5 w-3.5 flex-shrink-0 items-center [&>svg]:h-3.5 [&>svg]:w-3.5"
                    dangerouslySetInnerHTML={{ __html: primaryAction.icon }}
                  />
                )}
                {primaryAction.label}
              </button>
            )}
            {secondaryActions && secondaryActions.length > 0 && (
              <div className="relative">
                <button
                  ref={triggerRef}
                  type="button"
                  onClick={handleDropdownToggle}
                  onKeyDown={handleDropdownKeyDown}
                  className="rounded-md p-1.5 text-ink-400 transition-colors hover:bg-ink-100 hover:text-ink-700 dark:hover:bg-ink-800 dark:hover:text-ink-200"
                  aria-label="More actions"
                  aria-expanded={dropdownOpen}
                  aria-haspopup="menu"
                >
                  <MoreIcon className="w-4 h-4" />
                </button>
                {dropdownOpen && (
                  <div
                    ref={dropdownRef}
                    style={{
                      position: 'fixed',
                      top: menuPos.top !== undefined ? `${menuPos.top}px` : undefined,
                      bottom: menuPos.bottom !== undefined ? `${menuPos.bottom}px` : undefined,
                      right: `${menuPos.right}px`,
                    }}
                    className="z-50 min-w-[184px] overflow-hidden rounded-lg border border-ink-200 bg-white py-1 shadow-pop animate-scale-in dark:border-ink-700 dark:bg-ink-900"
                    role="menu"
                    onKeyDown={handleDropdownKeyDown}
                  >
                    {secondaryActions.map((action, i) => (
                      <button
                        key={i}
                        ref={(el) => { menuItemRefs.current[i] = el; }}
                        type="button"
                        onClick={() => handleSecondaryClick(action)}
                        onMouseEnter={() => setFocusedIndex(i)}
                        className={`
                          flex w-full items-center gap-2 px-3 py-2 text-left text-[12.5px] transition-colors
                          ${action.danger ? 'text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10' : 'text-ink-700 hover:bg-ink-50 dark:text-ink-200 dark:hover:bg-ink-800'}
                          ${focusedIndex === i ? 'bg-ink-50 dark:bg-ink-800' : ''}
                          ${action.className || ''}
                        `}
                        role="menuitem"
                        tabIndex={focusedIndex === i ? 0 : -1}
                      >
                        {action.icon && (
                          <span className="inline-block h-4 w-4 text-ink-400 [&>svg]:h-4 [&>svg]:w-4" dangerouslySetInnerHTML={{ __html: action.icon }} />
                        )}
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
        <tr className="bg-brand-50/50 dark:bg-brand-500/10">
          <td colSpan={99} className="border-b border-ink-100 px-4 py-4 dark:border-ink-800">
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
    <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border border-ink-200 bg-white p-4 dark:border-ink-800 dark:bg-ink-900">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium text-ink-900 dark:text-white">Record Payment</p>
          <p className="text-[12.5px] text-ink-500 dark:text-ink-400">
            {invoice.tenant_name} · Unit {invoice.unit_number} · {invoice.property_name}
          </p>
        </div>
        <span className="money text-[15px] font-semibold text-red-600 dark:text-red-400">
          Outstanding: {formatCurrency(invoice.outstanding_paisa)}
        </span>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-[13px] text-red-600 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="form-group">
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
        <div className="form-group">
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
        <div className="form-group">
          <label className="form-label">Transaction Reference</label>
          <input
            type="text"
            className="form-input"
            value={transactionReference}
            onChange={(e) => setTransactionReference(e.currentTarget.value)}
            placeholder="TXN123456"
          />
        </div>
        <div className="form-group">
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

      <div className="form-actions">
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

const REMINDER_VARIABLES = [
  { key: 'tenant', label: 'Tenant' },
  { key: 'unit', label: 'Unit' },
  { key: 'building', label: 'Building' },
  { key: 'property', label: 'Property' },
  { key: 'month', label: 'Month' },
  { key: 'amount', label: 'Amount' },
  { key: 'due', label: 'Due Date' },
  { key: 'org', label: 'Organization' },
] as const;

export function ExpandableReminderForm({ invoice, reminderContext, onSend, onCancel, sending }: ExpandableReminderFormProps) {
  const [language, setLanguage] = useState<'en' | 'bn'>('en');
  const [messageText, setMessageText] = useState(reminderContext.templates.en);
  const [error, setError] = useState('');

  const handleLanguageChange = (lang: 'en' | 'bn') => {
    setLanguage(lang);
    setMessageText(reminderContext.templates[lang]);
  };

  const insertVariable = (key: string) => {
    setMessageText(prev => prev + `{{${key}}}`);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(messageText);
    // Could add a toast here but keeping it simple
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

  const charCount = messageText.length;
  const charLimit = 1600;
  const isNearLimit = charCount > charLimit * 0.9;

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
        <div className="flex gap-2" role="group" aria-label="Select language">
          <button
            type="button"
            role="radio"
            aria-checked={language === 'en'}
            onClick={() => handleLanguageChange('en')}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              language === 'en'
                ? 'bg-primary-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600'
            }`}
          >
            English
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={language === 'bn'}
            onClick={() => handleLanguageChange('bn')}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              language === 'bn'
                ? 'bg-primary-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600'
            }`}
          >
            বাংলা
          </button>
        </div>
      </div>

      <div>
        <label className="form-label">Message Preview (editable)</label>

        <div className="flex flex-wrap gap-1.5 mb-2" role="group" aria-label="Insert template variables">
          {REMINDER_VARIABLES.map(v => (
            <button
              key={v.key}
              type="button"
              onClick={() => insertVariable(v.key)}
              className="px-2 py-1 text-xs bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 rounded border border-primary-200 dark:border-primary-800 hover:bg-primary-100 dark:hover:bg-primary-900/50 transition"
              title={`Insert {{${v.key}}}}`}
            >
              {`{{${v.key}}}`}
            </button>
          ))}
        </div>

        <textarea
          className="form-textarea font-mono text-sm"
          rows={6}
          value={messageText}
          onChange={(e) => setMessageText(e.currentTarget.value)}
          placeholder="Edit reminder message..."
          aria-describedby="reminder-char-count"
        />
        <div id="reminder-char-count" className="flex justify-between text-xs mt-1" aria-live="polite">
          <span className={isNearLimit ? 'text-amber-600 dark:text-amber-400' : 'text-gray-500 dark:text-gray-400'}>
            {charCount}/{charLimit} characters
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="text-primary-600 hover:underline dark:text-primary-400"
            disabled={charCount === 0}
            aria-label="Copy message to clipboard"
          >
            Copy
          </button>
        </div>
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