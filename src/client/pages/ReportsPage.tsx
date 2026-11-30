import { useState, useEffect } from 'preact/hooks';
import { reportApi, propertyApi, ownerApi } from '../utils/api';
import { formatCurrency, formatDate, getCurrentDateInDhaka, getDhakaDaysAgo } from '../../shared/utils';
import { showToast } from '../components/Toaster';
import { PageSkeleton } from '../components/LoadingSpinner';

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
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports</h1>
          <p className="page-subtitle">Billing, collection and net income across properties, tenants and owners.</p>
        </div>
        <button type="button" onClick={handleExportCsv} className="btn-secondary">
          <DownloadIcon /> Export CSV
        </button>
      </div>

      {/* Date Range & Filters */}
      <div className="toolbar">
        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="form-group min-w-0">
            <label htmlFor="startDate" className="label">From</label>
            <input id="startDate" type="date" className="input" value={dateRange.startDate} onChange={(e: Event) => setDateRange((prev) => ({ ...prev, startDate: (e.currentTarget as HTMLInputElement).value }))} />
          </div>
          <div className="form-group min-w-0">
            <label htmlFor="endDate" className="label">To</label>
            <input id="endDate" type="date" className="input" value={dateRange.endDate} onChange={(e: Event) => setDateRange((prev) => ({ ...prev, endDate: (e.currentTarget as HTMLInputElement).value }))} />
          </div>
          <div className="form-group min-w-0">
            <label htmlFor="propertyId" className="label">Property</label>
            <select id="propertyId" className="input" value={filters.propertyId} onChange={(e: Event) => setFilters({ ...filters, propertyId: (e.currentTarget as HTMLSelectElement).value })}>
              <option value="">All properties</option>
              {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="form-group min-w-0">
            <label htmlFor="ownerId" className="label">Owner</label>
            <select id="ownerId" className="input" value={filters.ownerId} onChange={(e: Event) => setFilters({ ...filters, ownerId: (e.currentTarget as HTMLSelectElement).value })}>
              <option value="">All owners</option>
              {owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="card overflow-hidden">
        <div className="border-b border-ink-200/80 px-4 dark:border-ink-800">
          <nav className="-mb-px flex gap-5 overflow-x-auto whitespace-nowrap" role="tablist">
            {[
              { id: 'property', label: 'Property report', shortLabel: 'Property' },
              { id: 'tenant', label: 'Tenant report', shortLabel: 'Tenant' },
              { id: 'monthly', label: 'Monthly summary', shortLabel: 'Monthly' },
              { id: 'owner', label: 'Owner statement', shortLabel: 'Owner' },
            ].map((tab) => (
              <button
                key={tab.id}
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`border-b-2 px-0.5 py-3 text-[13px] font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'border-brand-600 text-brand-700 dark:border-brand-400 dark:text-brand-300'
                    : 'border-transparent text-ink-500 hover:text-ink-800 dark:text-ink-400 dark:hover:text-ink-100'
                }`}
              >
                <span className="sm:hidden">{tab.shortLabel}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="p-5">
          {activeTab === 'property' && <PropertyReportView report={propertyReport} loading={loading} />}
          {activeTab === 'tenant' && <TenantReportView report={tenantReport} loading={loading} />}
          {activeTab === 'monthly' && <MonthlyReportView report={monthlyReport} loading={loading} />}
          {activeTab === 'owner' && <OwnerStatementView statement={ownerStatement} loading={loading} />}
        </div>
      </div>
    </div>
  );
}

function PropertyReportView({ report, loading }: { report: any; loading: boolean }) {  if (loading) return <PageSkeleton variant="reports" />;
  if (!report) return <p className="text-center text-gray-500 dark:text-gray-400 py-12">Select date range to generate report</p>;

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Rent Billed" value={formatCurrency(report.totals.rentBilled)} color="bg-emerald-500" />
        <StatCard label="Collected" value={formatCurrency(report.totals.paymentsCollected)} color="bg-teal-500" />
        <StatCard label="Expenses" value={formatCurrency(report.totals.expenses)} color="bg-orange-500" />
        <StatCard label="Net Income" value={formatCurrency(report.totals.netIncome)} color={report.totals.netIncome >= 0 ? 'bg-green-500' : 'bg-red-500'} />
      </div>

      {/* Property Details */}
      {report.report.map((propReport: any) => (
        <div key={propReport.property.id} className="card overflow-hidden">
          <div className="card-header">
            <div>
              <h3 className="card-title">{propReport.property.name}</h3>
              <p className="card-subtitle">{propReport.property.address}</p>
            </div>
          </div>
          <div className="p-4">
            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
              <StatCard label="Rent billed" value={formatCurrency(propReport.summary.rentBilled)} color="bg-blue-500" />
              <StatCard label="Collected" value={formatCurrency(propReport.summary.paymentsCollected)} color="bg-green-500" />
              <StatCard label="Expenses" value={formatCurrency(propReport.summary.expenses)} color="bg-orange-500" />
              <StatCard label="Outstanding" value={formatCurrency(propReport.summary.outstanding)} color="bg-red-500" />
              <StatCard label="Net income" value={formatCurrency(propReport.summary.netIncome)} color={propReport.summary.netIncome >= 0 ? 'bg-green-500' : 'bg-red-500'} />
            </div>

            {/* Units Table */}
            <h4 className="section-title mb-2">Units</h4>
            <div className="table-container hidden md:block">
              <table className="table">
                <thead>
                  <tr>
                    <th>Unit</th>
                    <th>Tenant</th>
                    <th>Agreement</th>
                    <th className="text-right">Monthly rent</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {propReport.units.map((unit: any) => (
                    <tr key={unit.id}>
                      <td className="cell-primary">{unit.unit_number}</td>
                      <td>{unit.agreement?.tenant_name || 'Vacant'}</td>
                      <td className="text-[12.5px] text-ink-500 dark:text-ink-400">{unit.agreement ? 'Active' : 'No agreement'}</td>
                      <td className="money whitespace-nowrap text-right">{formatCurrency(unit.monthly_rent_paisa)}</td>
                      <td><span className={`badge ${unit.occupancy_status === 'occupied' ? 'badge-success' : 'badge-gray'}`}>{unit.occupancy_status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-ink-100 md:hidden dark:divide-ink-800">
              {propReport.units.map((unit: any) => (
                <li key={unit.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[13px] font-medium">{unit.unit_number}</span>
                    <span className={`badge ${unit.occupancy_status === 'occupied' ? 'badge-success' : 'badge-gray'}`}>{unit.occupancy_status}</span>
                  </div>
                  <p className="mt-1 text-[12.5px] text-ink-500 dark:text-ink-400">{unit.agreement?.tenant_name || 'Vacant'}</p>
                  <div className="mt-1.5 flex items-center justify-between gap-3 text-[12.5px]">
                    <span className="text-ink-400 dark:text-ink-500">{unit.agreement ? 'Active agreement' : 'No agreement'}</span>
                    <span className="money whitespace-nowrap">{formatCurrency(unit.monthly_rent_paisa)}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ))}
    </div>
  );
}

function TenantReportView({ report, loading }: { report: any; loading: boolean }) {
  if (loading) return <PageSkeleton variant="reports" />;
  if (!report) return <p className="text-center text-gray-500 dark:text-gray-400 py-12">Select date range to generate report</p>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Rent Billed" value={formatCurrency(report.totals.rentBilled)} color="bg-emerald-500" />
        <StatCard label="Collected" value={formatCurrency(report.totals.paymentsCollected)} color="bg-teal-500" />
        <StatCard label="Outstanding" value={formatCurrency(report.totals.outstanding)} color="bg-red-500" />
        <StatCard label="Total Tenants" value={report.totals.totalTenants} color="bg-blue-500" />
      </div>

      <div className="table-container hidden md:block">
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
      <ul className="divide-y divide-ink-100 md:hidden dark:divide-ink-800">
        {report.report.map((tenant: any) => (
          <li key={tenant.tenant.id} className="py-3 first:pt-0 last:pb-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[13px] font-medium">{tenant.tenant.name}</p>
                <p className="text-[12.5px] text-ink-500 dark:text-ink-400">{tenant.tenant.phone}</p>
              </div>
              <span className={`money whitespace-nowrap text-[13px] font-medium ${tenant.summary.outstanding > 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                {formatCurrency(tenant.summary.outstanding)}
              </span>
            </div>
            <p className="mt-1 text-[12.5px] text-ink-500 dark:text-ink-400">
              Unit {tenant.tenant.unit_number} · {tenant.summary.invoiceCount} invoice{tenant.summary.invoiceCount === 1 ? '' : 's'}
            </p>
            <div className="mt-1.5 flex items-center justify-between gap-3 text-[12.5px]">
              <span className="text-ink-400 dark:text-ink-500">Rent {formatCurrency(tenant.tenant.monthly_rent_paisa)}</span>
              <span className="text-ink-400 dark:text-ink-500">Collected {formatCurrency(tenant.summary.paymentsCollected)}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function MonthlyReportView({ report, loading }: { report: any; loading: boolean }) {
  if (loading) return <PageSkeleton variant="reports" />;
  if (!report) return <p className="text-center text-gray-500 dark:text-gray-400 py-12">Select date range to generate report</p>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total Rent Billed" value={formatCurrency(report.totals.rentBilled)} color="bg-emerald-500" />
        <StatCard label="Total Collected" value={formatCurrency(report.totals.paymentsCollected)} color="bg-teal-500" />
        <StatCard label="Total Expenses" value={formatCurrency(report.totals.expenses)} color="bg-orange-500" />
        <StatCard label="Net Income" value={formatCurrency(report.totals.netIncome)} color={report.totals.netIncome >= 0 ? 'bg-green-500' : 'bg-red-500'} />
      </div>

      <div className="table-container hidden md:block">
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
      <ul className="divide-y divide-ink-100 md:hidden dark:divide-ink-800">
        {report.months.map((month: any) => (
          <li key={month.month} className="py-3 first:pt-0 last:pb-0">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[13px] font-medium">{month.monthName}</span>
              <span className={`money whitespace-nowrap text-[13px] font-medium ${month.netIncome >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                {formatCurrency(month.netIncome)}
              </span>
            </div>
            <div className="mt-1.5 grid grid-cols-3 gap-2 text-[12px]">
              <div className="min-w-0">
                <span className="block text-ink-400 dark:text-ink-500">Billed</span>
                <span className="money whitespace-nowrap">{formatCurrency(month.rentBilled)}</span>
              </div>
              <div className="min-w-0">
                <span className="block text-ink-400 dark:text-ink-500">Collected</span>
                <span className="money whitespace-nowrap">{formatCurrency(month.paymentsCollected)}</span>
              </div>
              <div className="min-w-0">
                <span className="block text-ink-400 dark:text-ink-500">Expenses</span>
                <span className="money whitespace-nowrap">{formatCurrency(month.expenses)}</span>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function OwnerStatementView({ statement, loading }: { statement: any; loading: boolean }) {
  if (loading) return <PageSkeleton variant="reports" />;
  if (!statement) return <p className="text-center text-gray-500 dark:text-gray-400 py-12">Select an owner and date range</p>;

  return (
    <div className="space-y-6">
      <div className="card p-6">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="text-xl font-bold text-gray-900 dark:text-white">{statement.owner.name}</h3>
            <p className="text-gray-500 dark:text-gray-400">{statement.owner.phone} · {statement.owner.email || 'No email'}</p>
          </div>
          <div className="sm:text-right">
            <p className="text-sm text-gray-500 dark:text-gray-400">Statement Period</p>
            <p className="font-medium">{formatDate(statement.period.startDate)} - {formatDate(statement.period.endDate)}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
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
          <div className="p-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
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

function StatCard({ label, value }: { label: string; value: string | number; color?: string }) {
  return (
    <div className="rounded-lg border border-ink-200 bg-white p-3.5 dark:border-ink-800 dark:bg-ink-900">
      <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-400 dark:text-ink-500">{label}</p>
      <p className="mt-1 text-[18px] font-semibold tabular-nums tracking-tight text-ink-900 dark:text-white">{value}</p>
    </div>
  );
}

function DownloadIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 4v10m0 0l-3.5-3.5M12 14l3.5-3.5M5 17.5V19a1 1 0 001 1h12a1 1 0 001-1v-1.5" /></svg>;
}