import { createContext, type ComponentChildren } from 'preact';
import { useContext, useState, useEffect } from 'preact/hooks';
import { authApi } from '../utils/api';
import type { AuthUser } from '../../shared/types';

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { name: string; email: string; phone?: string; password: string; organizationName: string; organizationType: 'individual_landlord' | 'property_management_company' }) => Promise<void>;
  logout: () => Promise<void>;
  switchOrganization: (organizationId: string) => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ComponentChildren }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    try {
      const response = await authApi.me();
      if (response.success && response.data?.user) {
        setUser(response.data.user);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const login = async (email: string, password: string) => {
    const response = await authApi.login(email, password);
    if (response.success && response.data?.user) {
      setUser(response.data.user);
    } else {
      throw new Error(response.error || 'Login failed');
    }
  };

  const register = async (data: { name: string; email: string; phone?: string; password: string; organizationName: string; organizationType: 'individual_landlord' | 'property_management_company' }) => {
    const response = await authApi.register(data);
    if (response.success && response.data?.user) {
      setUser(response.data.user);
    } else {
      throw new Error(response.error || 'Registration failed');
    }
  };

  const logout = async () => {
    await authApi.logout();
    setUser(null);
  };

  const switchOrganization = async (organizationId: string) => {
    const response = await authApi.switchOrganization(organizationId);
    if (response.success && response.data) {
      await refresh();
    } else {
      throw new Error(response.error || 'Failed to switch organization');
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, switchOrganization, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}