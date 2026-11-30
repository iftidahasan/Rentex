import { useState, useEffect } from 'preact/hooks';
import { reportApi, propertyApi, ownerApi } from '../utils/api';
import { formatCurrency, formatDate, getCurrentDateInDhaka, getDhakaDaysAgo } from '../../shared/utils';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { showToast } from '../components/Toaster';

interface PropertyReport {
  property: any;
  units: any[];
  agreements: any[];
  invoices: any[];
  payments: any[];
  expenses: any[];
  summary: {
    rentBilled: number;
    paymentsCollected: number;
    expenses: number;
    outstanding: number;
    netIncome: number;
  };
}

interface TenantReport {
  tenant: any;
  invoices: any[];
  payments: any[];
  summary: {
    rentBilled: number;
    paymentsCollected: number;
    outstanding: number;
    invoiceCount: number;
    paidInvoiceCount: number;
  };
}

interface MonthlyReport {
  month: number;
  monthName: string;
  rentBilled: number;
  paymentsCollected: number;
  expenses: number;
  netIncome: number;
}

interface OwnerStatement {
  owner: any;
  properties: any[];
  summary: {
    rentBilled: number;
    paymentsCollected: number;
    expenses: number;
    netIncome: number;
  };
}

export function ReportsPage() {
  const [activeTab, setActiveTab] = useState<'property' | 'tenant' | 'monthly' | 'owner'>('property');
  const [dateRange, setDateRange] = useState({
    startDate: getDhakaDaysAgo(30),
    endDate: getCurrentDateInDhaka(),
  });
  const [properties, setProperties] = useState<any[]>([]);
  const [owners, setOwners] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const [propertyReport, setPropertyReport] = useState<{ report: PropertyReport[]; totals: any } | null>(null);
  const [tenantReport, setTenantReport] = useState<{ report: TenantReport[]; totals: any } | null>(null);
  const [monthlyReport, setMonthlyReport] = useState<{ months: MonthlyReport[]; totals: any } | null>(null);
  const [ownerStatement, setOwnerStatement] = useState<OwnerStatement | null>(null);

  const [filters, setFilters] = useState({
    propertyId: '',
    ownerId: '',
  });

  useEffect(() => {
    loadPropertiesAndOwners();
  }, []);

  const loadPropertiesAndOwners = async () => {
    try {
      const [propsRes, ownersRes] = await Promise.all([
        propertyApi.list(),
        ownerApi.list(),
      ]);
      if (propsRes.success) setProperties(propsRes.data.properties);
      if (ownersRes.success) {
        setOwners(ownersRes.data.owners);
        if (ownersRes.data.owners.length > 0 && !filters.ownerId) {
          setFilters((prev) => ({ ...prev, ownerId: ownersRes.data.owners[0].id }));
        }
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to load data', message: error.message });
    }
  };

  const loadPropertyReport = async () => {
    setLoading(true);
    try {
      const res = await reportApi.getPropertyReport({
        ownerId: filters.ownerId || undefined,
        propertyId: filters.propertyId || undefined,
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
      });
      if (res.success) setPropertyReport(res.data);
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to load report', message: error.message });
    } finally {
      setLoading(false);
    }
  };

  const loadTenantReport = async () => {
    setLoading(true);
    try {
      const res = await reportApi.getTenantReport({
        propertyId: filters.propertyId || undefined,
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
      });
      if (res.success) setTenantReport(res.data);
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to load report', message: error.message });
    } finally {
      setLoading(false);
    }
  };

  const loadMonthlyReport = async () => {
    setLoading(true);
    try {
      const year = new Date(dateRange.endDate).getFullYear();
      const res = await reportApi.getMonthlyReport(year, filters.propertyId || undefined);
      if (res.success) setMonthlyReport(res.data);
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to load report', message: error.message });
    } finally {
      setLoading(false);
    }
  };

  const loadOwnerStatement = async () => {
    if (!filters.ownerId) return;
    setLoading(true);
    try {
      const res = await reportApi.getOwnerStatement({
        ownerId: filters.ownerId,
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
      });
      if (res.success) setOwnerStatement(res.data);
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to load statement', message: error.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    switch (activeTab) {
      case 'property':
        loadPropertyReport();
        break;
      case 'tenant':
        loadTenantReport();
        break;
      case 'monthly':
        loadMonthlyReport();
        break;
      case 'owner':
        loadOwnerStatement();
        break;
    }
  }, [activeTab, dateRange, filters]);

  const handleExportCsv = () => {
    const csvCell = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    let rows: string[][] = [];
    const filename = `rentex-${activeTab}-report.csv`;

    if (activeTab === 'property' && propertyReport) {
      rows = [
        ['Property', 'Address', 'Billed (BDT)', 'Collected (BDT)', 'Expenses (BDT)', 'Outstanding (BDT)', 'Net Income (BDT)'],
        ...propertyReport.report.map((r) => [
          r.property.name,
          r.property.address,
          (r.summary.rentBilled / 100).toFixed(2),
          (r.summary.paymentsCollected / 100).toFixed(2),
          (r.summary.expenses / 100).toFixed(2),
          (r.summary.outstanding / 100).toFixed(2),
          (r.summary.netIncome / 100).toFixed(2),
        ]),
      ];
    } else if (activeTab === 'tenant' && tenantReport) {
      rows = [
        ['Tenant', 'Phone', 'Unit', 'Invoices', 'Billed (BDT)', 'Collected (BDT)', 'Outstanding (BDT)'],
        ...tenantReport.report.map((r) => [
          r.tenant.name,
          r.tenant.phone,
          r.tenant.unit_number,
          String(r.summary.invoiceCount),
          (r.summary.rentBilled / 100).toFixed(2),
          (r.summary.paymentsCollected / 100).toFixed(2),
          (r.summary.outstanding / 100).toFixed(2),
        ]),
      ];
    } else if (activeTab === 'monthly' && monthlyReport) {
      rows = [
        ['Month', 'Billed (BDT)', 'Collected (BDT)', 'Expenses (BDT)', 'Net Income (BDT)'],
        ...monthlyReport.months.map((m) => [
          m.monthName,
          (m.rentBilled / 100).toFixed(2),
          (m.paymentsCollected / 100).toFixed(2),
          (m.expenses / 100).toFixed(2),
          (m.netIncome / 100).toFixed(2),
        ]),
      ];
    } else if (activeTab === 'owner' && ownerStatement) {
      rows = [
        ['Owner', 'Property', 'Billed (BDT)', 'Collected (BDT)', 'Expenses (BDT)', 'Net Income (BDT)'],
        ...ownerStatement.properties.map((p: any) => [
          ownerStatement.owner.name,
          p.property.name,
          (p.rentBilled / 100).toFixed(2),
          (p.paymentsCollected / 100).toFixed(2),
          (p.expenses / 100).toFixed(2),
          (p.netIncome / 100).toFixed(2),
        ]),
      ];
    }

    if (rows.length <= 1) {
      showToast({ type: 'warning', title: 'Nothing to export', message: 'Load report rows before exporting CSV.' });
      return;
    }

    const csv = rows.map((row) => row.map(csvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="page-header flex flex-col sm:flex-row sm:items-center gap-4">
        <h1 className="page-title">Reports</h1>
        <button type="button" onClick={handleExportCsv} className="btn-secondary text-sm">
          Export CSV
        </button>
      </div>

      {/* Date Range & Filters */}
      <div className="card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
          <div className="form-group">
            <label htmlFor="startDate" className="label">From</label>
            <input id="startDate" type="date" className="input" value={dateRange.startDate} onChange={(e: Event) => setDateRange((prev) => ({ ...prev, startDate: (e.currentTarget as HTMLInputElement).value }))} />
          </div>
          <div className="form-group">
            <label htmlFor="endDate" className="label">To</label>
            <input id="endDate" type="date" className="input" value={dateRange.endDate} onChange={(e: Event) => setDateRange((prev) => ({ ...prev, endDate: (e.currentTarget as HTMLInputElement).value }))} />
          </div>
          <div className="form-group">
            <label htmlFor="propertyId" className="label">Property</label>
            <select id="propertyId" className="input" value={filters.propertyId} onChange={(e: Event) => setFilters({ ...filters, propertyId: (e.currentTarget as HTMLSelectElement).value })}>
              <option value="">All Properties</option>
              {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="ownerId" className="label">Owner</label>
            <select id="ownerId" className="input" value={filters.ownerId} onChange={(e: Event) => setFilters({ ...filters, ownerId: (e.currentTarget as HTMLSelectElement).value })}>
              <option value="">All Owners</option>
              {owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="card">
        <div className="border-b border-gray-200 dark:border-gray-700">
          <nav className="flex gap-4 p-4 overflow-x-auto whitespace-nowrap" role="tablist">
            {[
              { id: 'property', label: 'Property Report' },
              { id: 'tenant', label: 'Tenant Report' },
              { id: 'monthly', label: 'Monthly Summary' },
              { id: 'owner', label: 'Owner Statement' },
            ].map((tab) => (
              <button
                key={tab.id}
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-4 py-2 font-medium text-sm border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                    : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="p-4">
          {activeTab === 'property' && <PropertyReportView report={propertyReport} loading={loading} />}
          {activeTab === 'tenant' && <TenantReportView report={tenantReport} loading={loading} />}
          {activeTab === 'monthly' && <MonthlyReportView report={monthlyReport} loading={loading} />}
          {activeTab === 'owner' && <OwnerStatementView statement={ownerStatement} loading={loading} />}
        </div>
      </div>
    </div>
  );
}

function PropertyReportView({ report, loading }: { report: any; loading: boolean }) {
  if (loading) return <div className="flex justify-center py-12"><LoadingSpinner /></div>;
  if (!report) return <p className="text-center text-gray-500 dark:text-gray-400 py-12">Select date range to generate report</p>;

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Rent Billed" value={formatCurrency(report.totals.rentBilled)} color="bg-emerald-500" />
        <StatCard label="Collected" value={formatCurrency(report.totals.paymentsCollected)} color="bg-teal-500" />
        <StatCard label="Expenses" value={formatCurrency(report.totals.expenses)} color="bg-orange-500" />
        <StatCard label="Net Income" value={formatCurrency(report.totals.netIncome)} color={report.totals.netIncome >= 0 ? 'bg-green-500' : 'bg-red-500'} />
      </div>

      {/* Property Details */}
      {report.report.map((propReport: any) => (
        <div key={propReport.property.id} className="card">
          <div className="p-4 border-b border-gray-200 dark:border-gray-700">
            <h3 className="font-semibold text-gray-900 dark:text-white">{propReport.property.name}</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">{propReport.property.address}</p>
          </div>
          <div className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 mb-4">
              <StatCard label="Rent Billed" value={formatCurrency(propReport.summary.rentBilled)} color="bg-blue-500" />
              <StatCard label="Collected" value={formatCurrency(propReport.summary.paymentsCollected)} color="bg-green-500" />
              <StatCard label="Expenses" value={formatCurrency(propReport.summary.expenses)} color="bg-orange-500" />
              <StatCard label="Outstanding" value={formatCurrency(propReport.summary.outstanding)} color="bg-red-500" />
              <StatCard label="Net Income" value={formatCurrency(propReport.summary.netIncome)} color={propReport.summary.netIncome >= 0 ? 'bg-green-500' : 'bg-red-500'} />
            </div>

            {/* Units Table */}
            <h4 className="font-medium mb-2">Units</h4>
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Unit</th>
                    <th>Tenant</th>
                    <th>Agreement</th>
                    <th>Monthly Rent</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {propReport.units.map((unit: any) => (
                    <tr key={unit.id}>
                      <td className="font-medium">{unit.unit_number}</td>
                      <td>{unit.agreement?.tenant_name || 'Vacant'}</td>
                      <td>{unit.agreement ? 'Active' : 'No Agreement'}</td>
                      <td>{formatCurrency(unit.monthly_rent_paisa)}</td>
                      <td><span className={`badge ${unit.occupancy_status === 'occupied' ? 'badge-success' : 'badge-gray'}`}>{unit.occupancy_status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function TenantReportView({ report, loading }: { report: any; loading: boolean }) {
  if (loading) return <div className="flex justify-center py-12"><LoadingSpinner /></div>;
  if (!report) return <p className="text-center text-gray-500 dark:text-gray-400 py-12">Select date range to generate report</p>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <StatCard label="Rent Billed" value={formatCurrency(report.totals.rentBilled)} color="bg-emerald-500" />
        <StatCard label="Collected" value={formatCurrency(report.totals.paymentsCollected)} color="bg-teal-500" />
        <StatCard label="Outstanding" value={formatCurrency(report.totals.outstanding)} color="bg-red-500" />
        <StatCard label="Total Tenants" value={report.totals.totalTenants} color="bg-blue-500" />
      </div>

      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              <th>Tenant</th>
              <th>Unit</th>
              <th>Monthly Rent</th>
              <th>Invoices</th>
              <th>Paid</th>
              <th>Outstanding</th>
            </tr>
          </thead>
          <tbody>
            {report.report.map((tenant: any) => (
              <tr key={tenant.tenant.id}>
                <td>
                  <div className="font-medium">{tenant.tenant.name}</div>
                  <div className="text-sm text-gray-500 dark:text-gray-400">{tenant.tenant.phone}</div>
                </td>
                <td>{tenant.tenant.unit_number}</td>
                <td>{formatCurrency(tenant.tenant.monthly_rent_paisa)}</td>
                <td>{tenant.summary.invoiceCount}</td>
                <td>{formatCurrency(tenant.summary.paymentsCollected)}</td>
                <td className={tenant.summary.outstanding > 0 ? 'text-red-600 dark:text-red-400 font-medium' : 'text-green-600 dark:text-green-400'}>
                  {formatCurrency(tenant.summary.outstanding)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MonthlyReportView({ report, loading }: { report: any; loading: boolean }) {
  if (loading) return <div className="flex justify-center py-12"><LoadingSpinner /></div>;
  if (!report) return <p className="text-center text-gray-500 dark:text-gray-400 py-12">Select date range to generate report</p>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <StatCard label="Total Rent Billed" value={formatCurrency(report.totals.rentBilled)} color="bg-emerald-500" />
        <StatCard label="Total Collected" value={formatCurrency(report.totals.paymentsCollected)} color="bg-teal-500" />
        <StatCard label="Total Expenses" value={formatCurrency(report.totals.expenses)} color="bg-orange-500" />
        <StatCard label="Net Income" value={formatCurrency(report.totals.netIncome)} color={report.totals.netIncome >= 0 ? 'bg-green-500' : 'bg-red-500'} />
      </div>

      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              <th>Month</th>
              <th>Rent Billed</th>
              <th>Collected</th>
              <th>Expenses</th>
              <th>Net Income</th>
            </tr>
          </thead>
          <tbody>
            {report.months.map((month: any) => (
              <tr key={month.month}>
                <td className="font-medium">{month.monthName}</td>
                <td>{formatCurrency(month.rentBilled)}</td>
                <td>{formatCurrency(month.paymentsCollected)}</td>
                <td>{formatCurrency(month.expenses)}</td>
                <td className={`font-medium ${month.netIncome >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                  {formatCurrency(month.netIncome)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function OwnerStatementView({ statement, loading }: { statement: any; loading: boolean }) {
  if (loading) return <div className="flex justify-center py-12"><LoadingSpinner /></div>;
  if (!statement) return <p className="text-center text-gray-500 dark:text-gray-400 py-12">Select an owner and date range</p>;

  return (
    <div className="space-y-6">
      <div className="card p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-xl font-bold text-gray-900 dark:text-white">{statement.owner.name}</h3>
            <p className="text-gray-500 dark:text-gray-400">{statement.owner.phone} · {statement.owner.email || 'No email'}</p>
          </div>
          <div className="text-right">
            <p className="text-sm text-gray-500 dark:text-gray-400">Statement Period</p>
            <p className="font-medium">{formatDate(statement.period.startDate)} - {formatDate(statement.period.endDate)}</p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <StatCard label="Rent Billed" value={formatCurrency(statement.summary.rentBilled)} color="bg-emerald-500" />
          <StatCard label="Collected" value={formatCurrency(statement.summary.paymentsCollected)} color="bg-teal-500" />
          <StatCard label="Expenses" value={formatCurrency(statement.summary.expenses)} color="bg-orange-500" />
          <StatCard label="Net Income" value={formatCurrency(statement.summary.netIncome)} color={statement.summary.netIncome >= 0 ? 'bg-green-500' : 'bg-red-500'} />
        </div>
      </div>

      {statement.properties.map((prop: any) => (
        <div key={prop.property.id} className="card">
          <div className="p-4 border-b border-gray-200 dark:border-gray-700">
            <h4 className="font-semibold text-gray-900 dark:text-white">{prop.property.name}</h4>
          </div>
          <div className="p-4 grid grid-cols-1 sm:grid-cols-4 gap-4">
            <StatCard label="Rent Billed" value={formatCurrency(prop.rentBilled)} color="bg-blue-500" />
            <StatCard label="Collected" value={formatCurrency(prop.paymentsCollected)} color="bg-green-500" />
            <StatCard label="Expenses" value={formatCurrency(prop.expenses)} color="bg-orange-500" />
            <StatCard label="Net Income" value={formatCurrency(prop.netIncome)} color={prop.netIncome >= 0 ? 'bg-green-500' : 'bg-red-500'} />
          </div>
        </div>
      ))}
    </div>
  );
}

function StatCard({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <div className="p-4 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
      <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
      <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{value}</p>
    </div>
  );
}