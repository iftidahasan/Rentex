import { ComponentChildren } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';

interface MobileCardListProps<T> {
  items: T[];
  renderCard: (item: T, index: number) => ComponentChildren;
  primaryAction?: (item: T) =>
    | { content: ComponentChildren; ariaLabel?: string; onClick?: () => void }
    | ComponentChildren;
  secondaryActions?: (item: T) => Array<{
    label: string;
    icon?: string;
    onClick: () => void;
    className?: string;
    danger?: boolean;
  }>;
  expandContent?: (item: T, onClose: () => void) => ComponentChildren;
  emptyState?: ComponentChildren;
  /** Stable identity for each row so filters/pagination do not reuse expanded state. */
  getKey?: (item: T) => string;
  loading?: boolean;
  /** Keep the current cards mounted and dim them while a filter/page loads. */
  refreshing?: boolean;
  skeletonCount?: number;
}

export function MobileCardList<T>({
  items,
  renderCard,
  primaryAction,
  secondaryActions,
  expandContent,
  emptyState,
  getKey,
  loading = false,
  refreshing = false,
  skeletonCount = 3,
}: MobileCardListProps<T>) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (loading || (refreshing && items.length === 0)) {
    return (
      <div className="space-y-3 lg:hidden" role="list" aria-label="Loading items">
        {Array.from({ length: skeletonCount }).map((_, i) => (
          <div key={i} className="card p-4 animate-pulse" role="listitem">
            <div className="space-y-3">
              <div className="h-4 w-3/4 rounded bg-ink-200 dark:bg-ink-700" />
              <div className="h-3 w-1/2 rounded bg-ink-100 dark:bg-ink-800" />
              <div className="h-3 w-1/3 rounded bg-ink-100 dark:bg-ink-800" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="lg:hidden" role="status">
        {emptyState}
      </div>
    );
  }

  return (
    <div
      className={`space-y-3 transition-opacity lg:hidden ${refreshing ? 'opacity-60' : ''}`}
      role="list"
      aria-label="Items"
      aria-busy={refreshing || undefined}
    >
      {items.map((item, index) => {
        const itemId = getKey ? getKey(item) : `card-${index}`;
        const isExpanded = expandedId === itemId;
        const primary = primaryAction?.(item);
        const primaryConfig =
          primary && typeof primary === 'object' && 'content' in (primary as any)
            ? (primary as { content: ComponentChildren; ariaLabel?: string; onClick?: () => void })
            : null;

        return (
          <div
            key={itemId}
            className="card transition-colors"
            role="listitem"
          >
            <div className="p-4">{renderCard(item, index)}</div>

            {(primaryAction || secondaryActions || expandContent) && (
              <div className="flex items-center justify-end gap-2 border-t border-ink-100 bg-ink-50/50 px-3 py-2 dark:border-ink-800 dark:bg-ink-950/40">
                {primary && (
                  <button
                    type="button"
                    onClick={primaryConfig?.onClick}
                    disabled={!primaryConfig?.onClick}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-ink-200 bg-white text-ink-600 transition-colors hover:bg-ink-50 hover:text-ink-900 disabled:cursor-default disabled:hover:bg-white disabled:hover:text-ink-600 dark:border-ink-700 dark:bg-ink-800 dark:text-ink-300 dark:hover:bg-ink-700 dark:hover:text-white dark:disabled:hover:bg-ink-800 dark:disabled:hover:text-ink-300 [&>svg]:h-[18px] [&>svg]:w-[18px]"
                    aria-label={primaryConfig?.ariaLabel || 'Primary action'}
                  >
                    {primaryConfig ? primaryConfig.content : primary}
                  </button>
                )}
                {secondaryActions && secondaryActions(item).length > 0 && (
                  <MobileActionMenu
                    actions={secondaryActions(item)}
                    onClose={() => setExpandedId(null)}
                  />
                )}
                {expandContent && (
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : itemId)}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-ink-200 bg-white text-ink-600 transition-colors hover:bg-ink-50 hover:text-ink-900 dark:border-ink-700 dark:bg-ink-800 dark:text-ink-300 dark:hover:bg-ink-700 dark:hover:text-white"
                    aria-label={isExpanded ? 'Collapse' : 'Expand'}
                    aria-expanded={isExpanded}
                  >
                    <ChevronIcon className={`h-[18px] w-[18px] transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                  </button>
                )}
              </div>
            )}

            {isExpanded && expandContent && (
              <div className="animate-slide-down border-t border-ink-100 px-4 py-4 dark:border-ink-800">
                {expandContent(item, () => setExpandedId(null))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

interface MobileActionMenuProps {
  actions: Array<{
    label: string;
    icon?: string;
    onClick: () => void;
    className?: string;
    danger?: boolean;
  }>;
  onClose: () => void;
}

function MobileActionMenu({ actions, onClose: _onClose }: MobileActionMenuProps) {
  const [open, setOpen] = useState(false);
  const [openDownward, setOpenDownward] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        open &&
        menuRef.current &&
        !menuRef.current.contains(target) &&
        (!triggerRef.current || !triggerRef.current.contains(target))
      ) {
        setOpen(false);
        setFocusedIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  useEffect(() => {
    if (open && focusedIndex >= 0 && itemRefs.current[focusedIndex]) {
      itemRefs.current[focusedIndex]?.focus();
    }
  }, [open, focusedIndex]);

  const toggleMenu = () => {
    if (!open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setOpenDownward(rect.top < 200);
    }
    setOpen(!open);
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setFocusedIndex(prev => (prev + 1) % actions.length);
        break;
      case 'ArrowUp':
        e.preventDefault();
        setFocusedIndex(prev => (prev - 1 + actions.length) % actions.length);
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (focusedIndex >= 0) {
          actions[focusedIndex].onClick();
          setOpen(false);
          setFocusedIndex(-1);
        }
        break;
      case 'Escape':
        e.preventDefault();
        setOpen(false);
        setFocusedIndex(-1);
        break;
      case 'Tab':
        e.preventDefault();
        setOpen(false);
        setFocusedIndex(-1);
        break;
    }
  };

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={toggleMenu}
        onKeyDown={handleKeyDown}
        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-ink-200 bg-white text-ink-600 transition-colors hover:bg-ink-50 hover:text-ink-900 dark:border-ink-700 dark:bg-ink-800 dark:text-ink-300 dark:hover:bg-ink-700 dark:hover:text-white"
        aria-label="More actions"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <MoreIcon className="h-[18px] w-[18px]" />
      </button>
      {open && (
        <div
          ref={menuRef}
          className={`absolute right-0 z-30 min-w-[176px] overflow-hidden rounded-lg border border-ink-200 bg-white py-1 shadow-pop animate-scale-in dark:border-ink-700 dark:bg-ink-900 ${
            openDownward ? 'top-full mt-1' : 'bottom-full mb-1'
          }`}
          role="menu"
          onKeyDown={handleKeyDown}
        >
          {actions.map((action, i) => (
            <button
              key={i}
              ref={(el) => { itemRefs.current[i] = el; }}
              type="button"
              onClick={() => { action.onClick(); setOpen(false); setFocusedIndex(-1); }}
              onMouseEnter={() => setFocusedIndex(i)}
              className={`
                flex min-h-[40px] w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] transition-colors
                ${action.danger ? 'text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10' : 'text-ink-700 hover:bg-ink-50 dark:text-ink-200 dark:hover:bg-ink-800'}
                ${focusedIndex === i ? 'bg-ink-50 dark:bg-ink-800' : ''}
                ${action.className || ''}
              `}
              role="menuitem"
              tabIndex={focusedIndex === i ? 0 : -1}
            >
              {action.icon && <span className="inline-block h-4 w-4 flex-shrink-0 text-ink-400 [&>svg]:h-4 [&>svg]:w-4" dangerouslySetInnerHTML={{ __html: action.icon }} />}
              <span className="truncate">{action.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ChevronIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>;
}

function MoreIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" /></svg>;
}