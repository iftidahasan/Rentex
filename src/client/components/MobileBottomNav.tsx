import { useState } from 'preact/hooks';
import { ComponentChildren } from 'preact';
import clsx from 'clsx';

interface NavItem {
  path: string;
  icon: ComponentChildren;
  label: string;
  badge?: number;
}

interface MobileBottomNavProps {
  items: NavItem[];
  currentPath: string;
  onNavigate: (path: string) => void;
  moreItems?: NavItem[];
  onMoreClick?: () => void;
}

const PRIMARY_NAV_MAX = 4;

export function MobileBottomNav({
  items,
  currentPath,
  onNavigate,
  moreItems = [],
  onMoreClick
}: MobileBottomNavProps) {
  const [showMore, setShowMore] = useState(false);

  const primaryItems = items.slice(0, PRIMARY_NAV_MAX);
  const secondaryItems = [...items.slice(PRIMARY_NAV_MAX), ...moreItems];

  const handleItemClick = (path: string) => {
    onNavigate(path);
    setShowMore(false);
  };

  const isItemActive = (path: string) =>
    currentPath === path || (path !== '/' && currentPath.startsWith(path));

  return (
    <>
      {/* Bottom Navigation Bar */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-ink-200/80 bg-white/95 backdrop-blur-xl dark:border-ink-800 dark:bg-ink-900/95 lg:hidden safe-area-bottom"
        role="navigation"
        aria-label="Primary navigation"
      >
        <div className="grid grid-cols-5">
          {primaryItems.map((item) => {
            const isActive = isItemActive(item.path);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => handleItemClick(item.path)}
                className={clsx(
                  'relative flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 pb-1.5 pt-2 transition-colors',
                  isActive
                    ? 'text-brand-700 dark:text-brand-300'
                    : 'text-ink-400 hover:text-ink-600 dark:text-ink-500 dark:hover:text-ink-300'
                )}
                aria-current={isActive ? 'page' : undefined}
                aria-label={item.label}
              >
                {isActive && <span className="absolute top-0 h-[2px] w-8 rounded-b-full bg-brand-600 dark:bg-brand-400" />}
                <span aria-hidden="true" className="[&>svg]:h-[21px] [&>svg]:w-[21px]">{item.icon}</span>
                <span className="max-w-[64px] truncate text-[10px] font-medium leading-3">{item.label}</span>
              </button>
            );
          })}

          {/* More button */}
          <button
            type="button"
            onClick={() => setShowMore(!showMore)}
            className={clsx(
              'flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 pb-1.5 pt-2 transition-colors',
              showMore
                ? 'text-brand-700 dark:text-brand-300'
                : 'text-ink-400 hover:text-ink-600 dark:text-ink-500 dark:hover:text-ink-300'
            )}
            aria-label="More options"
            aria-expanded={showMore}
            aria-controls="mobile-more-menu"
          >
            <svg className="h-[21px] w-[21px]" fill="none" stroke="currentColor" strokeWidth={1.7} viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 12a.75.75 0 11-1.5 0 .75.75 0 011.5 0zM12.75 12a.75.75 0 11-1.5 0 .75.75 0 011.5 0zM18.75 12a.75.75 0 11-1.5 0 .75.75 0 011.5 0z" />
            </svg>
            <span className="text-[10px] font-medium leading-3">More</span>
          </button>
        </div>
      </nav>

      {/* More Menu Sheet */}
      {showMore && secondaryItems.length > 0 && (
        <>
          <div
            className="fixed inset-0 z-30 bg-ink-950/50 backdrop-blur-sm lg:hidden animate-fade-in"
            onClick={() => setShowMore(false)}
            aria-hidden="true"
          />
          <div
            id="mobile-more-menu"
            className="fixed bottom-0 left-0 right-0 z-40 max-h-[74vh] overflow-hidden rounded-t-2xl border-t border-ink-200 bg-white shadow-pop dark:border-ink-800 dark:bg-ink-900 lg:hidden safe-area-bottom animate-slide-up"
            role="dialog"
            aria-modal="true"
            aria-label="More navigation options"
          >
            <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3 dark:border-ink-800">
              <div className="flex items-center gap-2">
                <span className="h-1 w-8 rounded-full bg-ink-200 dark:bg-ink-700" />
                <h2 className="text-[13px] font-semibold text-ink-900 dark:text-white">More</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowMore(false)}
                className="rounded-md p-1.5 text-ink-400 hover:bg-ink-100 dark:hover:bg-ink-800"
                aria-label="Close"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.7} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </div>
            <nav className="grid max-h-[56vh] grid-cols-2 gap-1.5 overflow-y-auto p-3" aria-label="Additional navigation">
              {secondaryItems.map((item) => {
                const isActive = isItemActive(item.path);
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => handleItemClick(item.path)}
                    className={clsx(
                      'flex min-h-[44px] items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium transition-colors',
                      isActive
                        ? 'bg-brand-50 text-brand-800 dark:bg-brand-500/10 dark:text-brand-200'
                        : 'text-ink-700 hover:bg-ink-50 dark:text-ink-300 dark:hover:bg-ink-800'
                    )}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <span className="flex-shrink-0 text-ink-400 [&>svg]:h-[18px] [&>svg]:w-[18px]" aria-hidden="true">{item.icon}</span>
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
              {onMoreClick && (
                <button
                  type="button"
                  onClick={() => { onMoreClick(); setShowMore(false); }}
                  className="flex min-h-[44px] items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium text-brand-700 hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-500/10"
                >
                  <svg className="h-[18px] w-[18px] flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={1.7} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                  <span>Settings</span>
                </button>
              )}
            </nav>
          </div>
        </>
      )}
    </>
  );
}
