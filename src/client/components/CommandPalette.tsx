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
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4" role="dialog" aria-modal="true" aria-label="Command Palette">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div className="relative w-full max-w-2xl bg-white dark:bg-gray-900 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden animate-slide-down">
        <div className="relative">
          <kbd className="absolute left-4 top-4 text-xs px-2 py-1 bg-gray-100 dark:bg-gray-800 rounded text-gray-500 dark:text-gray-400">⌘K</kbd>
          <input
            ref={inputRef}
            type="text"
            className="w-full px-12 py-4 text-lg bg-transparent border-0 focus:outline-none placeholder-gray-400 dark:placeholder-gray-500"
            placeholder="Search actions, jump anywhere..."
            value={query}
            onChange={(e) => {
              setQuery(e.currentTarget.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            autoFocus
            spellcheck={false}
          />
        </div>

        <div ref={listRef} className="max-h-[60vh] overflow-y-auto">
          {query && allFilteredActions.length === 0 && (
            <div className="px-4 py-8 text-center text-gray-500 dark:text-gray-400">
              No actions found for "{query}"
            </div>
          )}

          {filteredGroups.map((group, groupIndex) => (
            <div key={groupIndex} className="border-t border-gray-100 dark:border-gray-800">
              <div className="px-4 py-2 text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider bg-gray-50 dark:bg-gray-900/50">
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
                    className={`w-full px-4 py-3 text-left transition-colors ${
                      isSelected ? 'bg-primary-50 dark:bg-primary-900/30' : 'hover:bg-gray-50 dark:hover:bg-gray-800/50'
                    }`}
                    onClick={() => {
                      action.perform();
                      onClose();
                    }}
                    onMouseEnter={() => setSelectedIndex(globalIndex)}
                  >
                    <div className="flex items-center gap-3">
                      {action.icon && (
                        <span className="w-5 h-5 text-gray-400 dark:text-gray-500 flex-shrink-0" dangerouslySetInnerHTML={{ __html: action.icon }} />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className={`font-medium text-sm ${isSelected ? 'text-primary-600 dark:text-primary-400' : 'text-gray-900 dark:text-white'}`}>
                          {action.label}
                        </p>
                        {action.description && (
                          <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">{action.description}</p>
                        )}
                      </div>
                      {action.shortcut && (
                        <kbd className="text-xs px-2 py-0.5 bg-gray-100 dark:bg-gray-800 rounded text-gray-500 dark:text-gray-400 font-mono">
                          {action.shortcut}
                        </kbd>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          ))}

          {allFilteredActions.length === 0 && !query && (
            <div className="px-4 py-8 text-center text-gray-500 dark:text-gray-400">
              Type to search actions...
            </div>
          )}
        </div>

        <div className="px-4 py-2 border-t border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50">
          <p className="text-xs text-gray-400 dark:text-gray-500 text-center">
            ↑↓ Navigate · Enter Select · Esc Close
          </p>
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