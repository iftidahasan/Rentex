import { useState, useEffect, useRef } from 'preact/hooks';
import type { ComponentChildren, JSX } from 'preact';
import { useAuth } from '../hooks/useAuth';
import { authApi } from '../utils/api';
import { CommandPalette, useCommandPalette } from './CommandPalette';
import { showToast } from './Toaster';
import { MobileBottomNav } from './MobileBottomNav';
import clsx from 'clsx';

interface NavItem {
  name: string;
  path: string;
  icon: (props: { className?: string }) => JSX.Element;
}

const navigation: Array<{ section: string; items: NavItem[] }> = [
  {
    section: 'Overview',
    items: [
      { name: 'Dashboard', path: '/', icon: HomeIcon },
      { name: 'Occupancy', path: '/occupancy', icon: GridIcon },
      { name: 'Reports', path: '/reports', icon: ChartIcon },
    ],
  },
  {
    section: 'Portfolio',
    items: [
      { name: 'Properties', path: '/properties', icon: BuildingIcon },
      { name: 'Units', path: '/units', icon: DoorIcon },
      { name: 'Tenants', path: '/tenants', icon: UsersIcon },
      { name: 'Agreements', path: '/agreements', icon: DocumentIcon },
    ],
  },
  {
    section: 'Billing',
    items: [
      { name: 'Invoices', path: '/invoices', icon: InvoiceIcon },
      { name: 'Payments', path: '/payments', icon: WalletIcon },
      { name: 'Expenses', path: '/expenses', icon: ReceiptIcon },
    ],
  },
];

const settingsItem: NavItem = { name: 'Settings', path: '/settings', icon: CogIcon };

const pageTitles: Record<string, string> = {
  '/': 'Dashboard',
  '/occupancy': 'Occupancy',
  '/properties': 'Properties',
  '/units': 'Units',
  '/tenants': 'Tenants',
  '/agreements': 'Agreements',
  '/invoices': 'Invoices',
  '/payments': 'Payments',
  '/expenses': 'Expenses',
  '/reports': 'Reports',
  '/settings': 'Settings',
};

function initials(name?: string) {
  if (!name) return 'R';
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

export function Layout({ children }: { children: ComponentChildren }) {
  const { user, logout, switchOrganization } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [organizations, setOrganizations] = useState<Array<{ id: string; name: string; type: string; role: string }>>([]);
  const [orgLoading, setOrgLoading] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('rentex-theme') === 'dark';
  });
  const [currentPath, setCurrentPath] = useState(typeof window !== 'undefined' ? window.location.pathname : '/');
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Command Palette
  const { isOpen: paletteOpen, open: openPalette, close: closePalette, toggle: togglePalette, registerActions, actions } = useCommandPalette();

  // Register command palette actions based on current user/context
  useEffect(() => {
    const actions = [
      {
        id: 'generate-rent',
        label: 'Generate Rent',
        description: 'Generate monthly rent invoices for active agreements',
        icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M12 9v6m0 0H9m3-3l3 3-3 3" /></svg>`,
        keywords: ['rent', 'invoice', 'generate', 'monthly', 'billing'],
        category: 'action' as const,
        perform: () => { window.location.href = '/invoices'; },
        shortcut: 'G R'
      },
      {
        id: 'record-payment',
        label: 'Record Payment',
        description: 'Record a payment against an invoice',
        icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>`,
        keywords: ['payment', 'pay', 'record', 'collect', 'money'],
        category: 'action' as const,
        perform: () => { window.location.href = '/payments'; },
        shortcut: 'G P'
      },
      {
        id: 'add-tenant',
        label: 'Add Tenant',
        description: 'Register a new tenant',
        icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M12 4v16m8-8H4" /></svg>`,
        keywords: ['tenant', 'add', 'create', 'register', 'new'],
        category: 'action' as const,
        perform: () => { window.location.href = '/tenants'; },
        shortcut: 'G T'
      },
      {
        id: 'add-property',
        label: 'Add Property',
        description: 'Create a new property',
        icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>`,
        keywords: ['property', 'add', 'create', 'building', 'portfolio'],
        category: 'action' as const,
        perform: () => { window.location.href = '/properties'; },
      },
      {
        id: 'view-reports',
        label: 'View Reports',
        description: 'Open financial reports and analytics',
        icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>`,
        keywords: ['reports', 'analytics', 'financial', 'dashboard', 'charts'],
        category: 'navigation' as const,
        perform: () => { window.location.href = '/reports'; },
      },
      {
        id: 'settings',
        label: 'Settings',
        description: 'Manage organization, members, and preferences',
        icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>`,
        keywords: ['settings', 'preferences', 'organization', 'members', 'config'],
        category: 'navigation' as const,
        perform: () => { window.location.href = '/settings'; },
      },
      {
        id: 'dashboard',
        label: 'Dashboard',
        description: 'Go to portfolio overview dashboard',
        icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg>`,
        keywords: ['dashboard', 'home', 'overview', 'portfolio', 'kpi'],
        category: 'navigation' as const,
        perform: () => { window.location.href = '/'; },
        shortcut: 'G D'
      },
      {
        id: 'agreements',
        label: 'Agreements',
        description: 'Manage rental agreements',
        icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>`,
        keywords: ['agreements', 'lease', 'contract', 'rental', 'tenancy'],
        category: 'navigation' as const,
        perform: () => { window.location.href = '/agreements'; },
      },
      {
        id: 'expenses',
        label: 'Expenses',
        description: 'Record and view expenses',
        icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" /></svg>`,
        keywords: ['expenses', 'costs', 'spending', 'operating', 'bills'],
        category: 'navigation' as const,
        perform: () => { window.location.href = '/expenses'; },
      },
      {
        id: 'units',
        label: 'Units',
        description: 'Manage rental units and floors',
        icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M4 7a2 2 0 012-2h12a2 2 0 012 2v12H4V7zm4 4h2m4 0h2m-8 4h2m4 0h2" /></svg>`,
        keywords: ['units', 'floors', 'rooms', 'apartments', 'occupancy'],
        category: 'navigation' as const,
        perform: () => { window.location.href = '/units'; },
      },
      {
        id: 'occupancy',
        label: 'Occupancy Dashboard',
        description: 'View real-time unit occupancy overview',
        icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M4 7a2 2 0 012-2h12a2 2 0 012 2v12H4V7zm4 4h2m4 0h2m-8 4h2m4 0h2M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2z" /></svg>`,
        keywords: ['occupancy', 'dashboard', 'overview', 'units', 'vacancy'],
        category: 'navigation' as const,
        perform: () => { window.location.href = '/occupancy'; },
      },
    ];

    // Add org switch actions if multiple orgs
    if (organizations.length > 1) {
      organizations.forEach((org) => {
        actions.push({
          id: `switch-org-${org.id}`,
          label: `Switch to ${org.name}`,
          description: `${org.type === 'individual_landlord' ? 'Landlord' : 'Management Co.'}`,
          icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" /></svg>`,
          keywords: ['switch', 'organization', 'org', org.name.toLowerCase()],
          category: 'action' as const,
          perform: () => { handleSwitchOrg(org.id); },
        });
      });
    }

    registerActions(actions);
  }, [user?.organization_id, organizations, registerActions, handleSwitchOrg]);

  // Global keyboard shortcut for Command Palette (⌘K / Ctrl+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        togglePalette();
      }
      if (e.key === '?' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const activeElement = document.activeElement as HTMLElement | null;
        if (activeElement && (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA' || activeElement.isContentEditable)) {
          return;
        }
        e.preventDefault();
        showToast({
          type: 'info',
          title: 'Keyboard shortcuts',
          message: '⌘K — command palette · G D — dashboard · G R — generate rent · G P — payment · G T — tenant',
        });
      }
      if ((e.metaKey || e.ctrlKey) && e.shiftKey) {
        switch (e.key.toLowerCase()) {
          case 'd': e.preventDefault(); window.location.href = '/'; break;
          case 'r': e.preventDefault(); window.location.href = '/invoices'; break;
          case 'p': e.preventDefault(); window.location.href = '/payments'; break;
          case 't': e.preventDefault(); window.location.href = '/tenants'; break;
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [togglePalette]);

  useEffect(() => {
    const handlePopState = () => setCurrentPath(window.location.pathname);
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Keep the shell in sync with programmatic preact-router navigations (route()).
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.pathname !== currentPath) {
      setCurrentPath(window.location.pathname);
    }
  });

  useEffect(() => {
    const onClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', darkMode);
      localStorage.setItem('rentex-theme', darkMode ? 'dark' : 'light');
      window.dispatchEvent(new CustomEvent('rentex-theme-change', { detail: { dark: darkMode } }));
    }
  }, [darkMode]);

  useEffect(() => {
    const onThemeChange = (e: Event) => {
      const detail = (e as CustomEvent<{ dark: boolean }>).detail;
      if (typeof detail?.dark === 'boolean') {
        setDarkMode((prev) => (prev === detail.dark ? prev : detail.dark));
      }
    };
    window.addEventListener('rentex-theme-change', onThemeChange);
    return () => window.removeEventListener('rentex-theme-change', onThemeChange);
  }, []);

  useEffect(() => {
    loadOrganizations();
  }, []);

  async function loadOrganizations() {
    try {
      setOrgLoading(true);
      const orgResponse = await authApi.organizations();
      if (orgResponse.success && orgResponse.data?.organizations) {
        setOrganizations(orgResponse.data.organizations);
      }
    } catch (error) {
      console.error('Failed to load organizations:', error);
    } finally {
      setOrgLoading(false);
    }
  }

  async function handleLogout() {
    await logout();
  }

  async function handleSwitchOrg(orgId: string) {
    await switchOrganization(orgId);
    setSidebarOpen(false);
  }

  const currentOrg = organizations.find((org) => org.id === user?.organization_id);
  const pageTitle = pageTitles[currentPath] || (currentPath.startsWith('/tenants/') ? 'Tenant Profile' : 'Workspace');

  const isActive = (path: string) =>
    currentPath === path || (path !== '/' && currentPath.startsWith(path));

  return (
    <div className="min-h-screen bg-ink-50 dark:bg-ink-950">
      {/* Mobile sidebar overlay */}
      <div
        className={clsx(
          'fixed inset-0 z-40 bg-ink-950/60 backdrop-blur-sm transition-opacity lg:hidden',
          sidebarOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        )}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      {/* Sidebar */}
      <aside
        className={clsx(
          'app-sidebar fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col border-r border-white/[0.06] transition-transform duration-200 ease-out lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
        aria-label="Sidebar"
      >
        {/* Brand */}
        <div className="flex h-[60px] flex-shrink-0 items-center justify-between px-4">
          <a href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-brand-600 shadow-[0_1px_0_rgba(255,255,255,0.15)_inset,0_4px_10px_rgba(0,0,0,0.3)]">
              <BuildingIcon className="h-[17px] w-[17px] text-white" />
            </span>
            <span className="leading-none">
              <span className="block text-[15px] font-semibold tracking-tight text-white">RenTEX</span>
              <span className="mt-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-white/35">
                Rental operations
              </span>
            </span>
          </a>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-md p-1.5 text-white/50 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex flex-1 flex-col overflow-y-auto px-3 pb-4" role="navigation" aria-label="Main navigation">
          {navigation.map((group) => (
            <div key={group.section}>
              <p className="nav-section">{group.section}</p>
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <a
                    key={item.name}
                    href={item.path}
                    className={clsx('nav-link', isActive(item.path) && 'nav-link-active')}
                    aria-current={isActive(item.path) ? 'page' : undefined}
                    onClick={() => {
                      setCurrentPath(item.path);
                      setSidebarOpen(false);
                    }}
                  >
                    <item.icon />
                    {item.name}
                  </a>
                ))}
              </div>
            </div>
          ))}

          <div className="mt-auto border-t border-white/[0.06] pt-3">
            <a
              href={settingsItem.path}
              className={clsx('nav-link', isActive(settingsItem.path) && 'nav-link-active')}
              aria-current={isActive(settingsItem.path) ? 'page' : undefined}
              onClick={() => {
                setCurrentPath(settingsItem.path);
                setSidebarOpen(false);
              }}
            >
              <settingsItem.icon />
              Settings
            </a>
          </div>
        </nav>

        {/* Organization + user */}
        <div className="flex-shrink-0 border-t border-white/[0.06] p-3">
          {organizations.length > 1 ? (
            <div className="mb-3">
              <label htmlFor="orgSwitcher" className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">
                Organization
              </label>
              <div className="relative">
                <select
                  id="orgSwitcher"
                  className="w-full cursor-pointer appearance-none rounded-md border border-white/10 bg-white/[0.06] py-1.5 pl-2.5 pr-8 text-[12.5px] text-white/90 focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                  value={user?.organization_id}
                  onChange={(e: Event) => handleSwitchOrg((e.currentTarget as HTMLSelectElement).value)}
                  disabled={orgLoading}
                >
                  {organizations.map((org) => (
                    <option key={org.id} value={org.id} className="bg-ink-900 text-white">
                      {org.name} · {org.type === 'individual_landlord' ? 'Landlord' : 'Management'}
                    </option>
                  ))}
                </select>
                <ChevronIcon className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
              </div>
            </div>
          ) : null}

          <div className="flex items-center gap-2.5 rounded-lg px-1 py-1">
            <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-white/10 text-[11px] font-semibold uppercase text-white ring-1 ring-inset ring-white/10">
              {initials(user?.name)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-medium leading-4 text-white/90">{user?.name}</p>
              <p className="truncate text-[11px] leading-4 text-white/35">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="flex-shrink-0 rounded-md p-1.5 text-white/40 transition-colors hover:bg-white/10 hover:text-white"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogoutIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Skip link for accessibility */}
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] btn-primary">
        Skip to main content
      </a>

      {/* Main content */}
      <div className="lg:pl-[248px]">
        {/* Top bar */}
        <header className="topbar">
          <div className="flex h-[60px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                className="btn-icon lg:hidden"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open sidebar"
                aria-expanded={sidebarOpen}
              >
                <MenuIcon />
              </button>

              <div className="hidden min-w-0 items-center gap-2 sm:flex">
                <span className="truncate text-[13px] font-medium text-ink-400 dark:text-ink-500">
                  {currentOrg?.name || 'Workspace'}
                </span>
                <span className="text-ink-300 dark:text-ink-700">/</span>
                <span className="truncate text-[13px] font-semibold text-ink-900 dark:text-white">{pageTitle}</span>
              </div>
              <span className="truncate text-[13px] font-semibold text-ink-900 dark:text-white sm:hidden">{pageTitle}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={openPalette}
                className="hidden h-9 w-[230px] items-center gap-2 rounded-lg border border-ink-200 bg-ink-50/70 px-3 text-[12.5px] text-ink-400 transition-colors hover:border-ink-300 hover:bg-white dark:border-ink-700 dark:bg-ink-800/60 dark:text-ink-500 dark:hover:border-ink-600 md:flex"
                aria-label="Open command palette"
              >
                <SearchIcon className="h-4 w-4" />
                <span className="flex-1 text-left">Search or jump to…</span>
                <span className="kbd">⌘K</span>
              </button>

              <button
                type="button"
                onClick={openPalette}
                className="btn-icon md:hidden"
                aria-label="Search"
              >
                <SearchIcon />
              </button>

              <button
                type="button"
                onClick={() => setDarkMode((prev) => !prev)}
                className="btn-icon"
                aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                title={darkMode ? 'Light mode' : 'Dark mode'}
              >
                {darkMode ? <SunIcon /> : <MoonIcon />}
              </button>

              <span className="mx-1 hidden h-5 w-px bg-ink-200 dark:bg-ink-800 sm:block" />

              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((prev) => !prev)}
                  className="flex items-center gap-2 rounded-lg p-1 transition-colors hover:bg-ink-100 dark:hover:bg-ink-800"
                  aria-haspopup="menu"
                  aria-expanded={userMenuOpen}
                >
                  <span className="avatar h-8 w-8">{initials(user?.name)}</span>
                  <span className="hidden text-left lg:block">
                    <span className="block text-[12.5px] font-medium leading-4 text-ink-900 dark:text-white">{user?.name}</span>
                    <span className="block text-[11px] capitalize leading-4 text-ink-400">{user?.role?.replace('_', ' ')}</span>
                  </span>
                  <ChevronIcon className="hidden h-4 w-4 text-ink-400 lg:block" />
                </button>

                {userMenuOpen && (
                  <div
                    className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-xl border border-ink-200 bg-white p-1 shadow-pop animate-scale-in dark:border-ink-700 dark:bg-ink-900"
                    role="menu"
                  >
                    <div className="border-b border-ink-100 px-3 py-2.5 dark:border-ink-800">
                      <p className="truncate text-[13px] font-medium text-ink-900 dark:text-white">{user?.name}</p>
                      <p className="truncate text-[11.5px] text-ink-500 dark:text-ink-400">{user?.email}</p>
                    </div>
                    <a
                      href="/settings"
                      className="mt-1 flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium text-ink-700 hover:bg-ink-50 dark:text-ink-200 dark:hover:bg-ink-800"
                      role="menuitem"
                    >
                      <CogIcon className="h-4 w-4 text-ink-400" />
                      Settings
                    </a>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium text-ink-700 hover:bg-ink-50 dark:text-ink-200 dark:hover:bg-ink-800"
                      role="menuitem"
                    >
                      <LogoutIcon className="h-4 w-4 text-ink-400" />
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main id="main-content" className="page-shell pb-24 lg:pb-10" role="main">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <MobileBottomNav
        items={[
          { path: '/', icon: <HomeIcon className="w-5 h-5" />, label: 'Home' },
          { path: '/units', icon: <DoorIcon className="w-5 h-5" />, label: 'Units' },
          { path: '/invoices', icon: <InvoiceIcon className="w-5 h-5" />, label: 'Invoices' },
          { path: '/tenants', icon: <UsersIcon className="w-5 h-5" />, label: 'Tenants' },
        ]}
        currentPath={currentPath}
        onNavigate={(path) => { window.location.href = path; setSidebarOpen(false); }}
        moreItems={[
          { path: '/occupancy', icon: <GridIcon className="w-5 h-5" />, label: 'Occupancy' },
          { path: '/properties', icon: <BuildingIcon className="w-5 h-5" />, label: 'Properties' },
          { path: '/agreements', icon: <DocumentIcon className="w-5 h-5" />, label: 'Agreements' },
          { path: '/payments', icon: <WalletIcon className="w-5 h-5" />, label: 'Payments' },
          { path: '/expenses', icon: <ReceiptIcon className="w-5 h-5" />, label: 'Expenses' },
          { path: '/reports', icon: <ChartIcon className="w-5 h-5" />, label: 'Reports' },
        ]}
        onMoreClick={() => window.location.href = '/settings'}
      />

      {/* Command Palette */}
      <CommandPalette
        isOpen={paletteOpen}
        onClose={closePalette}
        actions={actions}
      />
    </div>
  );
}

/* ============ ICONS (18px, 1.7 stroke) ============ */
function IconBase({ className, children }: { className?: string; children: ComponentChildren }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth={1.7} viewBox="0 0 24 24" aria-hidden="true">
      {children}
    </svg>
  );
}

function HomeIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 10.5L12 3l9 7.5M5.25 9.75V20a1 1 0 001 1h3.5v-5.25a1 1 0 011-1h2.5a1 1 0 011 1V21h3.5a1 1 0 001-1V9.75" />
    </IconBase>
  );
}

function BuildingIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 21h16.5M4.5 21V5.25A1.25 1.25 0 015.75 4h7.5a1.25 1.25 0 011.25 1.25V21M14.5 21V9.5h3.75A1.25 1.25 0 0119.5 10.75V21M8 8h1.5M8 11.5h1.5M8 15h1.5M11.5 8H13M11.5 11.5H13M11.5 15H13" />
    </IconBase>
  );
}

function DoorIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 21h16M6 21V4.75A1.25 1.25 0 017.25 3.5h9.5A1.25 1.25 0 0118 4.75V21M14 12h.01" />
    </IconBase>
  );
}

function UsersIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.5v-1.25a4.25 4.25 0 00-4.25-4.25h-2.5A4.25 4.25 0 004 18.25v1.25M12 7.25a3.25 3.25 0 11-6.5 0 3.25 3.25 0 016.5 0zM20 19.5v-1.25a4.25 4.25 0 00-3.2-4.12M15.2 4.15a3.25 3.25 0 010 6.2" />
    </IconBase>
  );
}

function DocumentIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M14.25 3.75H7.5A1.75 1.75 0 005.75 5.5v13A1.75 1.75 0 007.5 20.25h9a1.75 1.75 0 001.75-1.75V7.5l-4-3.75zM14 3.75V7.5h4.25M8.75 12.5h6.5M8.75 16h4.5" />
    </IconBase>
  );
}

function InvoiceIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M14.25 3.75H7.5A1.75 1.75 0 005.75 5.5v13A1.75 1.75 0 007.5 20.25h9a1.75 1.75 0 001.75-1.75V7.5l-4-3.75zM14 3.75V7.5h4.25M9 12.75h.01M12 12.75h.01M15 12.75h.01M9 16h.01M12 16h.01M15 16h.01" />
    </IconBase>
  );
}

function WalletIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 7.5A2.25 2.25 0 016 5.25h12A2.25 2.25 0 0120.25 7.5v9A2.25 2.25 0 0118 18.75H6a2.25 2.25 0 01-2.25-2.25v-9z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 8.25h16.5M16.5 13.5h.008v.008H16.5V13.5z" />
    </IconBase>
  );
}

function ReceiptIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 3.75h12v16.5l-2.25-1.5-1.875 1.5L12 18.75l-1.875 1.5L8.25 18.75 6 20.25V3.75zM9.75 8.25h4.5M9.75 12h4.5" />
    </IconBase>
  );
}

function ChartIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 20.25h16.5M6.75 20.25v-6M12 20.25V9M17.25 20.25v-9.75" />
    </IconBase>
  );
}

function GridIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 4.5h6v6h-6v-6zM13.5 4.5h6v6h-6v-6zM4.5 13.5h6v6h-6v-6zM13.5 13.5h6v6h-6v-6z" />
    </IconBase>
  );
}

function CogIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </IconBase>
  );
}

function LogoutIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A1.25 1.25 0 0014.5 4h-8A1.25 1.25 0 005.25 5.25v13.5A1.25 1.25 0 006.5 20h8a1.25 1.25 0 001.25-1.25V15M18.75 12H9.75m9 0l-3-3m3 3l-3 3" />
    </IconBase>
  );
}

function MenuIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 6.75h16M4 12h16M4 17.25h16" />
    </IconBase>
  );
}

function CloseIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
    </IconBase>
  );
}

function SunIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3.25v1.5M12 19.25v1.5M20.75 12h-1.5M4.75 12h-1.5M18.19 5.81l-1.06 1.06M6.87 17.13l-1.06 1.06M18.19 18.19l-1.06-1.06M6.87 6.87L5.81 5.81M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" />
    </IconBase>
  );
}

function MoonIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 14.15A8.25 8.25 0 019.85 3.75a8.25 8.25 0 1010.4 10.4z" />
    </IconBase>
  );
}

function SearchIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 15.75L20 20M17.25 10.75a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z" />
    </IconBase>
  );
}

function ChevronIcon({ className }: { className?: string }) {
  return (
    <IconBase className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 10l4 4 4-4" />
    </IconBase>
  );
}
