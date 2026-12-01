import { useEffect } from 'preact/hooks';
import { Router } from 'preact-router';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { PropertiesPage } from './pages/PropertiesPage';
import { UnitsPage } from './pages/UnitsPage';
import { TenantsPage } from './pages/TenantsPage';
import { TenantProfilePage } from './pages/TenantProfilePage';
import { AgreementsPage } from './pages/AgreementsPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { OccupancyDashboardPage } from './pages/OccupancyDashboardPage';
import { Layout } from './components/Layout';
import { LoadingSpinner } from './components/LoadingSpinner';
import { ToastProvider } from './components/Toaster';

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingSpinner />;
  }

  if (!user) {
    return (
      <Router>
        <LoginPage path="/login" />
        <RegisterPage path="/register" />
        <LoginPage default />
      </Router>
    );
  }

  return (
    <Layout>
      <Router>
        <DashboardPage path="/" />
        <PropertiesPage path="/properties" />
        <UnitsPage path="/units" />
        <TenantsPage path="/tenants" />
        <TenantProfilePage path="/tenants/:tenantId" />
        <AgreementsPage path="/agreements" />
        <InvoicesPage path="/invoices" />
        <PaymentsPage path="/payments" />
        <ExpensesPage path="/expenses" />
        <ReportsPage path="/reports" />
        <SettingsPage path="/settings" />
        <OccupancyDashboardPage path="/occupancy" />
        <DashboardPage default />
      </Router>
    </Layout>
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