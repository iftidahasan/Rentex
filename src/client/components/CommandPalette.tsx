import { useState, useEffect, useRef, useCallback } from 'preact/hooks';
import { showToast } from './Toaster';

export interface CommandAction {
  id: string;
  label: string;
  description?: string;
  icon?: string;
  keywords: string[];
  category: 'navigation' | 'action' | 'data';
  perform: () => void | Promise<void>;
  shortcut?: string;
}

export interface CommandGroup {
  label: string;
  actions: CommandAction[];
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  actions: CommandAction[];
}

function fuzzyMatch(query: string, text: string): boolean {
  const q = query.toLowerCase().trim();
  const t = text.toLowerCase();
  if (!q) return true;
  let i = 0;
  for (const char of t) {
    if (char === q[i]) i++;
    if (i === q.length) return true;
  }
  return false;
}

function scoreMatch(query: string, text: string): number {
  const q = query.toLowerCase().trim();
  const t = text.toLowerCase();
  if (!q) return 0;
  if (t === q) return 100;
  if (t.startsWith(q)) return 90;
  if (t.includes(q)) return 80;
  let score = 0;
  let i = 0;
  for (const char of t) {
    if (char === q[i]) {
      score += 10;
      i++;
      if (i === q.length) break;
    }
  }
  return score;
}

export function CommandPalette({ isOpen, onClose, actions }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [groups, setGroups] = useState<CommandGroup[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      inputRef.current?.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    const categorized = new Map<string, CommandAction[]>();
    for (const action of actions) {
      const cat = action.category;
      if (!categorized.has(cat)) categorized.set(cat, []);
      categorized.get(cat)!.push(action);
    }

    const categoryOrder: Array<{ key: string; label: string }> = [
      { key: 'action', label: 'Actions' },
      { key: 'navigation', label: 'Navigation' },
      { key: 'data', label: 'Data' },
    ];

    const newGroups: CommandGroup[] = [];
    for (const { key, label } of categoryOrder) {
      const items = categorized.get(key);
      if (items && items.length > 0) {
        newGroups.push({ label, actions: items });
      }
    }
    setGroups(newGroups);
  }, [actions]);

  const filteredGroups = groups.map((group) => {
    const filtered = group.actions
      .map((action) => ({
        action,
        score: Math.max(
          scoreMatch(query, action.label),
          scoreMatch(query, action.description || ''),
          ...action.keywords.map((k) => scoreMatch(query, k))
        ),
      }))
      .filter((item) => item.score > 0 || !query)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.action);
    return { ...group, actions: filtered };
  }).filter((g) => g.actions.length > 0);

  const allFilteredActions = filteredGroups.flatMap((g) => g.actions);
  const clampedIndex = Math.min(selectedIndex, allFilteredActions.length - 1);

  useEffect(() => {
    setSelectedIndex(clampedIndex);
  }, [allFilteredActions.length, clampedIndex]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!isOpen) return;

      switch (e.key) {
        case 'Escape':
          e.preventDefault();
          onClose();
          break;
        case 'ArrowDown':
          e.preventDefault();
          setSelectedIndex((prev) => Math.min(prev + 1, allFilteredActions.length - 1));
          break;
        case 'ArrowUp':
          e.preventDefault();
          setSelectedIndex((prev) => Math.max(prev - 1, 0));
          break;
        case 'Enter': {
          e.preventDefault();
          const action = allFilteredActions[clampedIndex];
          if (action) {
            action.perform();
            onClose();
          }
          break;
        }
        case 'Tab':
          e.preventDefault();
          break;
      }
    },
    [isOpen, onClose, allFilteredActions, clampedIndex]
  );

  useEffect(() => {
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, handleKeyDown]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[10vh]" role="dialog" aria-modal="true" aria-label="Command Palette">
      <div className="absolute inset-0 bg-ink-950/50 backdrop-blur-sm animate-fade-in" onClick={onClose} aria-hidden="true" />
      <div className="relative w-full max-w-xl overflow-hidden rounded-xl border border-ink-200 bg-white shadow-pop animate-scale-in dark:border-ink-700 dark:bg-ink-900">
        <div className="flex items-center gap-2.5 border-b border-ink-100 px-4 dark:border-ink-800">
          <svg className="h-4 w-4 flex-shrink-0 text-ink-400" fill="none" stroke="currentColor" strokeWidth={1.7} viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 15.75L20 20M17.25 10.75a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            className="h-12 flex-1 border-0 bg-transparent px-0 text-[14px] text-ink-900 shadow-none focus:outline-none focus:ring-0 dark:text-white"
            placeholder="Search actions, jump anywhere…"
            value={query}
            onChange={(e) => {
              setQuery(e.currentTarget.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            autoFocus
            spellcheck={false}
          />
          <kbd className="kbd flex-shrink-0">ESC</kbd>
        </div>

        <div ref={listRef} className="max-h-[52vh] overflow-y-auto py-2">
          {query && allFilteredActions.length === 0 && (
            <div className="px-4 py-10 text-center text-[13px] text-ink-500 dark:text-ink-400">
              No results for “{query}”
            </div>
          )}

          {filteredGroups.map((group, groupIndex) => (
            <div key={groupIndex} className="pb-1">
              <div className="px-4 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-400 dark:text-ink-500">
                {group.label}
              </div>
              {group.actions.map((action, actionIndex) => {
                const globalIndex = group.actions.slice(0, actionIndex).length +
                  filteredGroups.slice(0, groupIndex).reduce((sum, g) => sum + g.actions.length, 0);
                const isSelected = globalIndex === clampedIndex;
                return (
                  <button
                    key={action.id}
                    type="button"
                    className={`mx-2 flex w-[calc(100%-1rem)] items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors ${
                      isSelected ? 'bg-brand-50 dark:bg-brand-500/10' : 'hover:bg-ink-50 dark:hover:bg-ink-800/60'
                    }`}
                    onClick={() => {
                      action.perform();
                      onClose();
                    }}
                    onMouseEnter={() => setSelectedIndex(globalIndex)}
                  >
                    {action.icon && (
                      <span
                        className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md ring-1 ring-inset ${
                          isSelected
                            ? 'bg-white text-brand-700 ring-brand-600/15 dark:bg-ink-800 dark:text-brand-300 dark:ring-brand-400/20'
                            : 'bg-ink-50 text-ink-500 ring-ink-200/70 dark:bg-ink-800 dark:text-ink-400 dark:ring-ink-700'
                        }`}
                      >
                        <span className="h-4 w-4 [&>svg]:h-4 [&>svg]:w-4" dangerouslySetInnerHTML={{ __html: action.icon }} />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-[13px] font-medium ${isSelected ? 'text-brand-800 dark:text-brand-200' : 'text-ink-800 dark:text-ink-100'}`}>
                        {action.label}
                      </span>
                      {action.description && (
                        <span className="mt-0.5 block truncate text-[11.5px] text-ink-500 dark:text-ink-400">{action.description}</span>
                      )}
                    </span>
                    {action.shortcut && <kbd className="kbd flex-shrink-0">{action.shortcut}</kbd>}
                  </button>
                );
              })}
            </div>
          ))}

          {allFilteredActions.length === 0 && !query && (
            <div className="px-4 py-10 text-center text-[13px] text-ink-500 dark:text-ink-400">
              Type to search actions…
            </div>
          )}
        </div>

        <div className="flex items-center justify-center gap-4 border-t border-ink-100 bg-ink-50/60 px-4 py-2 text-[11px] text-ink-400 dark:border-ink-800 dark:bg-ink-950/40 dark:text-ink-500">
          <span><kbd className="kbd">↑</kbd> <kbd className="kbd">↓</kbd> navigate</span>
          <span><kbd className="kbd">↵</kbd> select</span>
          <span><kbd className="kbd">esc</kbd> close</span>
        </div>
      </div>
    </div>
  );
}

export function useCommandPalette() {
  const [isOpen, setIsOpen] = useState(false);
  const [actions, setActions] = useState<CommandAction[]>([]);

  const registerActions = useCallback((newActions: CommandAction[]) => {
    setActions((prev) => {
      const existing = new Map(prev.map((a) => [a.id, a]));
      for (const action of newActions) {
        existing.set(action.id, action);
      }
      return Array.from(existing.values());
    });
  }, []);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((prev) => !prev), []);

  return { isOpen, open, close, toggle, registerActions, actions };
}