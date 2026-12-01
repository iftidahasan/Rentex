import { useState, useEffect } from 'preact/hooks';
import { useAuth } from '../hooks/useAuth';
import { authApi, organizationApi } from '../utils/api';
import { showToast } from '../components/Toaster';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { PageSkeleton } from '../components/LoadingSpinner';
import { InlineRefreshing } from '../components/InlineLoading';

interface Organization {
  id: string;
  name: string;
  type: string;
  role: string;
}

interface Member {
  id: string;
  user_id: string;
  role: string;
  status: string;
  created_at: string;
  name: string;
  email: string;
  phone: string | null;
}

export function SettingsPage() {
  const { user, switchOrganization } = useAuth();
  const [activeTab, setActiveTab] = useState<'profile' | 'organization' | 'members'>('profile');
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteForm, setInviteForm] = useState({ email: '', role: 'staff' });
  const [showDeleteMemberConfirm, setShowDeleteMemberConfirm] = useState<string | null>(null);

  const currentOrg = organizations.find((o) => o.id === user?.organization_id);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [orgsRes, membersRes] = await Promise.all([
        authApi.organizations(),
        organizationApi.getMembers(),
      ]);
      if (orgsRes.success) setOrganizations(orgsRes.data.organizations);
      if (membersRes.success) setMembers(membersRes.data.members);
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to load data', message: error.message });
    } finally {
      setLoading(false);
      setHasLoaded(true);
    }
  };

  const handleSwitchOrg = async (orgId: string) => {
    try {
      await switchOrganization(orgId);
      loadData();
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to switch', message: error.message });
    }
  };

  const handleInvite = async (e: Event) => {
    e.preventDefault();
    try {
      const res = await organizationApi.inviteMember(inviteForm);
      if (res.success) {
        showToast({ type: 'success', title: 'Member invited' });
        setShowInviteModal(false);
        setInviteForm({ email: '', role: 'staff' });
        loadData();
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to invite', message: error.message });
    }
  };

  const handleUpdateMember = async (memberId: string, data: { role?: string; status?: string }) => {
    try {
      const res = await organizationApi.updateMember(memberId, data);
      if (res.success) {
        showToast({ type: 'success', title: 'Member updated' });
        loadData();
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to update', message: error.message });
    }
  };

  const handleDeleteMember = async (memberId: string) => {
    try {
      const res = await organizationApi.removeMember(memberId);
      if (res.success) {
        showToast({ type: 'success', title: 'Member removed' });
        loadData();
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to remove', message: error.message });
    }
    setShowDeleteMemberConfirm(null);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="page-header flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Settings</h1>
        {loading && hasLoaded && <InlineRefreshing label="Syncing settings…" />}
      </div>

      {/* Tabs */}
      <div className="card">
        <div className="border-b border-gray-200 dark:border-gray-700">
          <nav className="flex gap-1 overflow-x-auto whitespace-nowrap p-2 sm:gap-4 sm:p-4" role="tablist">
            {[
              { id: 'profile', label: 'Profile', icon: UserIcon },
              { id: 'organization', label: 'Organization', icon: BuildingIcon },
              { id: 'members', label: 'Members', icon: UsersIcon },
            ].map((tab) => (
              <button
                key={tab.id}
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-1.5 border-b-2 px-2.5 py-2 text-sm font-medium transition-colors sm:gap-2 sm:px-4 ${
                  activeTab === tab.id
                    ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                    : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
                }`}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="p-6">
          {activeTab === 'profile' && <ProfileTab user={user} currentOrg={currentOrg} />}
          {activeTab === 'organization' && (
            <OrganizationTab
              organizations={organizations}
              currentOrgId={user?.organization_id || ''}
              onSwitch={handleSwitchOrg}
              loading={loading}
              initialLoading={!hasLoaded}
            />
          )}
          {activeTab === 'members' && (
            <MembersTab
              members={members}
              userId={user?.id || ''}
              onInvite={() => setShowInviteModal(true)}
              onUpdate={handleUpdateMember}
              onDelete={(id) => setShowDeleteMemberConfirm(id)}
              loading={loading}
              initialLoading={!hasLoaded}
            />
          )}
        </div>
      </div>

      {/* Invite Member Modal */}
      <Modal isOpen={showInviteModal} onClose={() => setShowInviteModal(false)} title="Invite Member">
        <form onSubmit={handleInvite} className="space-y-4">
          <div className="form-group">
            <label htmlFor="email" className="label">Email *</label>
            <input id="email" type="email" className="input" value={inviteForm.email} onChange={(e: Event) => setInviteForm({ ...inviteForm, email: (e.currentTarget as HTMLInputElement).value })} placeholder="member@example.com" required />
          </div>
          <div className="form-group">
            <label htmlFor="role" className="label">Role *</label>
            <select id="role" className="input" value={inviteForm.role} onChange={(e: Event) => setInviteForm({ ...inviteForm, role: (e.currentTarget as HTMLSelectElement).value })} required>
              <option value="admin">Admin</option>
              <option value="property_manager">Property Manager</option>
              <option value="accountant">Accountant</option>
              <option value="staff">Staff</option>
              <option value="owner">Owner (Read-only)</option>
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <button type="button" onClick={() => setShowInviteModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Send Invitation</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!showDeleteMemberConfirm}
        onClose={() => setShowDeleteMemberConfirm(null)}
        onConfirm={() => handleDeleteMember(showDeleteMemberConfirm!)}
        title="Remove Member"
        message="Are you sure you want to remove this member from the organization?"
        confirmText="Remove"
        confirmClass="btn-danger"
      />
    </div>
  );
}

function ProfileTab({ user, currentOrg }: { user: any; currentOrg?: Organization }) {
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('rentex-theme') === 'dark';
  });

  useEffect(() => {
    const onThemeChange = (e: Event) => {
      const detail = (e as CustomEvent<{ dark: boolean }>).detail;
      if (typeof detail?.dark === 'boolean') setDarkMode(detail.dark);
    };
    window.addEventListener('rentex-theme-change', onThemeChange);
    return () => window.removeEventListener('rentex-theme-change', onThemeChange);
  }, []);

  const toggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', next);
      localStorage.setItem('rentex-theme', next ? 'dark' : 'light');
      window.dispatchEvent(new CustomEvent('rentex-theme-change', { detail: { dark: next } }));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4 rounded-lg border border-ink-200 bg-ink-50/60 p-4 dark:border-ink-800 dark:bg-ink-950/40">
        <span className="avatar h-14 w-14 text-[18px]">
          {(user?.name || 'U').split(' ').filter(Boolean).slice(0, 2).map((part: string) => part[0]).join('').toUpperCase()}
        </span>
        <div className="min-w-0">
          <h3 className="truncate text-[17px] font-semibold text-ink-900 dark:text-white">{user?.name}</h3>
          <p className="truncate text-[12.5px] text-ink-500 dark:text-ink-400">{user?.email}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="badge badge-info capitalize">{user?.role?.replace('_', ' ')}</span>
            {currentOrg && <span className="badge badge-gray">{currentOrg.name}</span>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="card p-5">
          <h4 className="mb-3 text-[13px] font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400">Account information</h4>
          <dl className="divide-y divide-ink-100 text-[13px] dark:divide-ink-800">
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-ink-500 dark:text-ink-400">Name</dt>
              <dd className="font-medium text-right">{user?.name}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-ink-500 dark:text-ink-400">Email</dt>
              <dd className="font-medium text-right truncate">{user?.email}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-ink-500 dark:text-ink-400">Role</dt>
              <dd className="font-medium capitalize text-right">{user?.role?.replace('_', ' ')}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-ink-500 dark:text-ink-400">Organization</dt>
              <dd className="font-medium text-right">{currentOrg?.name || user?.organization_id?.slice(0, 8)}</dd>
            </div>
          </dl>
        </div>

        <div className="card p-5">
          <h4 className="mb-3 text-[13px] font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400">Workspace settings</h4>
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[13px] font-medium text-ink-900 dark:text-white">Dark mode</p>
                <p className="text-[12px] text-ink-500 dark:text-ink-400">{darkMode ? 'Dark theme active' : 'Light theme active'}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={darkMode}
                onClick={toggleDarkMode}
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${darkMode ? 'bg-brand-600' : 'bg-ink-300 dark:bg-ink-700'}`}
                aria-label="Toggle dark mode"
              >
                <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow ring-0 transition ${darkMode ? 'translate-x-[18px]' : 'translate-x-[3px]'}`} />
              </button>
            </div>
            <div className="space-y-2.5 border-t border-ink-100 pt-3 text-[12.5px] dark:border-ink-800">
              <div className="flex items-center justify-between gap-4">
                <span className="text-ink-500 dark:text-ink-400">Currency & timezone</span>
                <span className="font-medium text-ink-800 dark:text-ink-200">BDT (৳) · Asia/Dhaka</span>
              </div>
              <div className="flex items-start justify-between gap-4">
                <span className="flex-shrink-0 text-ink-500 dark:text-ink-400">Rent reminders</span>
                <span className="flex flex-wrap items-center justify-end gap-1.5">
                  <span className="badge badge-success">WhatsApp</span>
                  <span className="badge badge-gray">SMS · Coming soon</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function OrganizationTab({ organizations, currentOrgId, onSwitch, loading, initialLoading }: { organizations: Organization[]; currentOrgId: string; onSwitch: (id: string) => void; loading: boolean; initialLoading: boolean }) {
  if (initialLoading && organizations.length === 0) return <PageSkeleton variant="settings" />;

  return (
    <div
      className={`space-y-4 transition-opacity ${loading ? 'opacity-60' : ''}`}
      aria-busy={loading || undefined}
    >
      {organizations.map((org) => (
        <div key={org.id} className={`p-4 border rounded-lg ${org.id === currentOrgId ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20' : 'border-gray-200 dark:border-gray-700'}`}>
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-semibold text-gray-900 dark:text-white">{org.name}</h4>
              <div className="flex items-center gap-2 mt-1">
                <span className={`badge ${org.type === 'individual_landlord' ? 'badge-info' : 'badge-warning'}`}>
                  {org.type === 'individual_landlord' ? 'Individual Landlord' : 'Management Company'}
                </span>
                <span className="badge badge-gray">{org.role}</span>
              </div>
            </div>
            {org.id !== currentOrgId && (
              <button onClick={() => onSwitch(org.id)} className="btn-secondary" disabled={loading}>
                Switch
              </button>
            )}
            {org.id === currentOrgId && (
              <span className="px-3 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 rounded-full text-sm font-medium">Current</span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function MembersTab({ members, userId, onInvite, onUpdate, onDelete, loading, initialLoading }: { members: Member[]; userId: string; onInvite: () => void; onUpdate: (id: string, data: any) => void; onDelete: (id: string) => void; loading: boolean; initialLoading: boolean }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-gray-900 dark:text-white">Organization Members</h3>
        <button onClick={onInvite} className="btn-primary" disabled={loading}>
          <PlusIcon /> Invite Member
        </button>
      </div>

      {initialLoading && members.length === 0 ? (
        <div className="flex justify-center py-12"><PageSkeleton variant="settings" /></div>
      ) : (
        <div
          className={`space-y-3 transition-opacity ${loading ? 'opacity-60' : ''}`}
          aria-busy={loading || undefined}
        >
          {members.map((member) => (
            <div key={member.id} className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-primary-100 dark:bg-primary-900 flex items-center justify-center flex-shrink-0">
                    <UserIcon className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-gray-900 dark:text-white truncate">{member.name}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400 truncate">{member.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <select
                    value={member.role}
                    onChange={(e: Event) => onUpdate(member.id, { role: (e.currentTarget as HTMLSelectElement).value })}
                    className="input w-auto text-sm py-1.5"
                    disabled={loading || member.user_id === userId}
                  >
                    <option value="admin">Admin</option>
                    <option value="property_manager">Property Manager</option>
                    <option value="accountant">Accountant</option>
                    <option value="staff">Staff</option>
                    <option value="owner">Owner</option>
                  </select>
                  <select
                    value={member.status}
                    onChange={(e: Event) => onUpdate(member.id, { status: (e.currentTarget as HTMLSelectElement).value })}
                    className="input w-auto text-sm py-1.5"
                    disabled={loading || member.user_id === userId}
                  >
                    <option value="active">Active</option>
                    <option value="invited">Invited</option>
                    <option value="suspended">Suspended</option>
                  </select>
                  {member.user_id !== userId && (
                    <button onClick={() => onDelete(member.id)} className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-red-500" aria-label="Remove member" title="Remove">
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
          {members.length === 0 && (
            <p className="text-center text-gray-500 dark:text-gray-400 py-8">No members yet. Invite your first member.</p>
          )}
        </div>
      )}
    </div>
  );
}

// Icons
function UserIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>;
}

function BuildingIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>;
}

function UsersIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>;
}

function PlusIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>;
}

function TrashIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>;
}