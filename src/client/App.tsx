import { useEffect } from 'preact/hooks';
import { Router } from 'preact-router';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { PropertiesPage } from './pages/PropertiesPage';
import { UnitsPage } from './pages/UnitsPage';
import { TenantsPage } from './pages/TenantsPage';
import { AgreementsPage } from './pages/AgreementsPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { Layout } from './components/Layout';
import { LoadingSpinner } from './components/LoadingSpinner';
import { ToastProvider } from './components/Toaster';
import type { ComponentChildren } from 'preact';

function PrivateRoute({ children }: { children: ComponentChildren }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingSpinner />;
  }

  if (!user) {
    return <Router><LoginPage path="/login" /></Router>;
  }

  return <>{children}</>;
}

function AppRoutes() {
  const { loading } = useAuth();

  if (loading) {
    return <LoadingSpinner />;
  }

  return (
    <Router>
      <LoginPage path="/login" />
      <RegisterPage path="/register" />
      <PrivateRoute>
        <Layout>
          <DashboardPage path="/" />
          <PropertiesPage path="/properties" />
          <UnitsPage path="/units" />
          <TenantsPage path="/tenants" />
          <AgreementsPage path="/agreements" />
          <InvoicesPage path="/invoices" />
          <PaymentsPage path="/payments" />
          <ExpensesPage path="/expenses" />
          <ReportsPage path="/reports" />
          <SettingsPage path="/settings" />
        </Layout>
      </PrivateRoute>
    </Router>
  );
}

export default function App() {
  useEffect(() => {
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      const savedTheme = localStorage.getItem('rentex-theme');
      if (savedTheme === 'dark') {
        document.documentElement.classList.add('dark');
      }
    }
  }, []);

  return (
    <AuthProvider>
      <ToastProvider>
        <AppRoutes />
      </ToastProvider>
    </AuthProvider>
  );
}