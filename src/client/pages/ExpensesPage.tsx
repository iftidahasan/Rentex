import { useState, useEffect } from 'preact/hooks';
import { expenseApi, propertyApi, unitApi } from '../utils/api';
import { formatCurrency, formatDate, getCurrentDateInDhaka, takaInputToPaisa } from '../../shared/utils';
import { showToast } from '../components/Toaster';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MobileCardList } from '../components/MobileCardList';
import { DataSectionLoading, InlineRefreshing } from '../components/InlineLoading';
import { InlinePagination } from '../components/InlinePagination';
import { useInlineQuery } from '../hooks/useInlineQuery';

interface Expense {
  id: string;
  property_id: string;
  unit_id: string | null;
  category_id: string;
  amount_paisa: number;
  expense_date: string;
  description: string;
  receipt_reference: string | null;
  status: string;
  category_name: string;
  property_name: string;
  unit_number: string | null;
}

interface Category {
  id: string;
  name: string;
}

interface Property {
  id: string;
  name: string;
}

interface UnitOption {
  id: string;
  unit_number: string;
  property_id: string;
  building_name: string;
}

interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

const PAGE_SIZE = 20;
const EMPTY_PAGINATION: Pagination = { page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 0 };

export function ExpensesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [units, setUnits] = useState<UnitOption[]>([]);
  const [referenceLoading, setReferenceLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ propertyId: '', categoryId: '', startDate: '', endDate: '' });

  const expensesQuery = useInlineQuery(
    async () => {
      const res = await expenseApi.list({ ...filters, page, pageSize: PAGE_SIZE });
      if (!res.success) {
        return { expenses: [] as Expense[], pagination: { ...EMPTY_PAGINATION, page } };
      }
      return {
        expenses: res.data.expenses as Expense[],
        pagination: (res.data.pagination ?? { ...EMPTY_PAGINATION, page }) as Pagination,
      };
    },
    [filters.propertyId, filters.categoryId, filters.startDate, filters.endDate, page],
    {
      initialData: { expenses: [] as Expense[], pagination: EMPTY_PAGINATION },
      onError: (error: any) => {
        showToast({ type: 'error', title: 'Failed to load expenses', message: error.message });
      },
    }
  );
  const { data: expenseList, initialLoading, refreshing, reload } = expensesQuery;
  const expenses = expenseList.expenses;
  const pagination = expenseList.pagination;

  const updateFilters = (patch: Partial<typeof filters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setPage(1);
  };

  // If voiding the last row shortens the result set, fall back to the last
  // valid page instead of showing an empty page.
  useEffect(() => {
    if (pagination.totalPages > 0 && page > pagination.totalPages) {
      setPage(pagination.totalPages);
    }
  }, [page, pagination.totalPages]);

  const loadReferenceData = async () => {
    try {
      const [categoriesRes, propertiesRes, unitsRes] = await Promise.all([
        expenseApi.getCategories(),
        propertyApi.list(),
        unitApi.list(),
      ]);
      if (categoriesRes.success) setCategories(categoriesRes.data.categories);
      if (propertiesRes.success) setProperties(propertiesRes.data.properties);
      if (unitsRes.success) setUnits(unitsRes.data.units);
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to load expense options', message: error.message });
    } finally {
      setReferenceLoading(false);
    }
  };

  useEffect(() => {
    loadReferenceData();
  }, []);

  const [showModal, setShowModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [categoryName, setCategoryName] = useState('');
  const [expenseForm, setExpenseForm] = useState({
    propertyId: '',
    unitId: '',
    categoryId: '',
    amountPaisa: 0,
    expenseDate: getCurrentDateInDhaka(),
    description: '',
    receiptReference: '',
  });

  const openCreateModal = () => {
    setEditingExpense(null);
    setExpenseForm({
      propertyId: properties[0]?.id || '',
      unitId: '',
      categoryId: categories[0]?.id || '',
      amountPaisa: 0,
      expenseDate: getCurrentDateInDhaka(),
      description: '',
      receiptReference: '',
    });
    setShowModal(true);
  };

  const openEditModal = (expense: Expense) => {
    setEditingExpense(expense);
    setExpenseForm({
      propertyId: expense.property_id,
      unitId: expense.unit_id || '',
      categoryId: expense.category_id,
      amountPaisa: expense.amount_paisa,
      expenseDate: expense.expense_date,
      description: expense.description,
      receiptReference: expense.receipt_reference || '',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    try {
      const data = {
        propertyId: expenseForm.propertyId,
        unitId: expenseForm.unitId || null,
        categoryId: expenseForm.categoryId,
        amountPaisa: expenseForm.amountPaisa,
        expenseDate: expenseForm.expenseDate,
        description: expenseForm.description,
        receiptReference: expenseForm.receiptReference || undefined,
      };
      if (editingExpense) {
        const res = await expenseApi.update(editingExpense.id, data);
        if (res.success) {
          showToast({ type: 'success', title: 'Expense updated' });
          reload();
        }
      } else {
        const res = await expenseApi.create(data);
        if (res.success) {
          showToast({ type: 'success', title: 'Expense recorded' });
          reload();
        }
      }
      setShowModal(false);
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to save', message: error.message });
    }
  };

  const handleDelete = async (expenseId: string) => {
    try {
      const res = await expenseApi.update(expenseId, { status: 'voided' });
      if (res.success) {
        showToast({ type: 'success', title: 'Expense voided' });
        reload();
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to void', message: error.message });
    }
    setShowDeleteConfirm(null);
  };

  const handleCreateCategory = async () => {
    if (!categoryName.trim()) return;
    try {
      const res = await expenseApi.createCategory(categoryName.trim());
      if (res.success) {
        showToast({ type: 'success', title: 'Category created' });
        reload();
        loadReferenceData();
        setCategoryName('');
        setShowCategoryModal(false);
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to create category', message: error.message });
    }
  };

  const propertyUnits = units.filter((u) => u.property_id === expenseForm.propertyId);

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">Expenses</h1>
          <p className="page-subtitle">Operating costs and property upkeep, recorded against each property.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowCategoryModal(true)} className="btn-secondary">
            <TagIcon /> Categories
          </button>
          <button onClick={openCreateModal} className="btn-primary" disabled={referenceLoading}>
            <PlusIcon /> Record expense
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="toolbar">
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="form-group min-w-0">
            <label htmlFor="propertyId" className="label">Property</label>
            <select id="propertyId" className="input" value={filters.propertyId} onChange={(e: Event) => updateFilters({ propertyId: (e.currentTarget as HTMLSelectElement).value })}>
              <option value="">All properties</option>
              {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="form-group min-w-0">
            <label htmlFor="categoryId" className="label">Category</label>
            <select id="categoryId" className="input" value={filters.categoryId} onChange={(e: Event) => updateFilters({ categoryId: (e.currentTarget as HTMLSelectElement).value })}>
              <option value="">All categories</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="form-group min-w-0">
            <label htmlFor="startDate" className="label">From</label>
            <input id="startDate" type="date" className="input" value={filters.startDate} onChange={(e: Event) => updateFilters({ startDate: (e.currentTarget as HTMLInputElement).value })} />
          </div>
          <div className="form-group min-w-0">
            <label htmlFor="endDate" className="label">To</label>
            <input id="endDate" type="date" className="input" value={filters.endDate} onChange={(e: Event) => updateFilters({ endDate: (e.currentTarget as HTMLInputElement).value })} />
          </div>
        </div>
        <div className="flex flex-shrink-0 items-center justify-end gap-2 whitespace-nowrap pb-1.5 pl-1 text-[12px] text-ink-500 dark:text-ink-400">
          {refreshing ? <InlineRefreshing /> : initialLoading ? 'Loading…' : `${pagination.total} expense${pagination.total === 1 ? '' : 's'}`}
        </div>
      </div>

      {/* Expenses Table */}
      <div className="card hidden lg:block">
        <div className="table-container">
          {initialLoading || (refreshing && expenses.length === 0) ? (
            <DataSectionLoading variant="table" columns={9} />
          ) : (
            <table className={`table transition-opacity ${refreshing ? 'opacity-60' : ''}`} aria-busy={refreshing || undefined}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Property</th>
                  <th>Unit</th>
                  <th>Category</th>
                  <th className="text-right">Amount</th>
                  <th>Description</th>
                  <th>Reference</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map((expense) => (
                  <tr key={expense.id}>
                    <td className="whitespace-nowrap text-[12.5px] text-ink-500 dark:text-ink-400">{formatDate(expense.expense_date)}</td>
                    <td className="cell-primary">{expense.property_name}</td>
                    <td className="text-[12.5px]">{expense.unit_number || '—'}</td>
                    <td><span className="badge badge-info">{expense.category_name}</span></td>
                    <td className="money whitespace-nowrap text-right">{formatCurrency(expense.amount_paisa)}</td>
                    <td className="max-w-xs truncate text-[12.5px] text-ink-500 dark:text-ink-400">{expense.description}</td>
                    <td className="cell-mono">{expense.receipt_reference || '—'}</td>
                    <td><span className={`badge ${expense.status === 'recorded' ? 'badge-success' : 'badge-danger'}`}>{expense.status}</span></td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => openEditModal(expense)} className="btn-icon h-8 w-8" aria-label="Edit expense" title="Edit expense">
                          <EditIcon />
                        </button>
                        {expense.status === 'recorded' && (
                          <button onClick={() => setShowDeleteConfirm(expense.id)} className="btn-icon h-8 w-8 text-red-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:border-red-500/30 dark:hover:bg-red-500/10" aria-label="Void expense" title="Void expense">
                            <BanIcon />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {expenses.length === 0 && !initialLoading && !refreshing && (
                  <tr>
                    <td colSpan={9} className="py-12">
                      <div className="empty-state">
                        <div className="empty-state-icon">
                          <ReceiptIcon />
                        </div>
                        <p className="empty-state-title">No expenses recorded</p>
                        <p className="empty-state-description">Log maintenance, utilities and other property costs to track net income.</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
        <InlinePagination
          page={pagination.page}
          pageSize={pagination.pageSize}
          total={pagination.total}
          totalPages={pagination.totalPages}
          onPageChange={setPage}
          busy={refreshing}
          itemLabel="expenses"
        />
      </div>

      {/* Mobile Expense Cards */}
      <MobileCardList
        items={expenses}
        renderCard={(expense) => (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12.5px] tabular-nums text-ink-500 dark:text-ink-400">{formatDate(expense.expense_date)}</span>
              <span className={`badge ${expense.status === 'recorded' ? 'badge-success' : 'badge-danger'}`}>{expense.status}</span>
            </div>
            <div>
              <p className="font-medium">{expense.property_name}</p>
              <p className="text-[12.5px] text-ink-500 dark:text-ink-400">
                {expense.unit_number ? `Unit ${expense.unit_number}` : 'Common / property-wide'}
              </p>
            </div>
            <div className="flex items-end justify-between gap-3 border-t border-ink-100 pt-2.5 dark:border-ink-800">
              <span className="badge badge-info">{expense.category_name}</span>
              <span className="money whitespace-nowrap text-[14px] font-semibold">{formatCurrency(expense.amount_paisa)}</span>
            </div>
            <p className="line-clamp-2 text-[12.5px] text-ink-500 dark:text-ink-400">{expense.description}</p>
            {expense.receipt_reference && <p className="cell-mono">Ref: {expense.receipt_reference}</p>}
          </div>
        )}
        secondaryActions={(expense) => [
          {
            label: 'Edit expense',
            icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>`,
            onClick: () => openEditModal(expense),
          },
          ...(expense.status === 'recorded' ? [{
            label: 'Void expense',
            icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>`,
            onClick: () => setShowDeleteConfirm(expense.id),
            danger: true,
          }] : []),
        ]}
        emptyState={
          <div className="empty-state">
            <div className="empty-state-icon">
              <ReceiptIcon />
            </div>
            <p className="empty-state-title">No expenses recorded</p>
            <p className="empty-state-description">Log maintenance, utilities and other property costs to track net income.</p>
          </div>
        }
        loading={initialLoading}
        refreshing={refreshing}
        getKey={(expense) => expense.id}
      />

      <InlinePagination
        page={pagination.page}
        pageSize={pagination.pageSize}
        total={pagination.total}
        totalPages={pagination.totalPages}
        onPageChange={setPage}
        busy={refreshing}
        itemLabel="expenses"
        className="card lg:hidden"
      />

      {/* Expense Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editingExpense ? 'Edit Expense' : 'Record Expense'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="expensePropertyId" className="label">Property *</label>
              <select id="expensePropertyId" className="input" value={expenseForm.propertyId} onChange={(e: Event) => {
                const nextPropId = (e.currentTarget as HTMLSelectElement).value;
                const unitMatches = units.some((u) => u.id === expenseForm.unitId && u.property_id === nextPropId);
                setExpenseForm({ ...expenseForm, propertyId: nextPropId, unitId: unitMatches ? expenseForm.unitId : '' });
              }} required>
                {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="expenseUnitId" className="label">Unit (optional)</label>
              <select id="expenseUnitId" className="input" value={expenseForm.unitId} onChange={(e: Event) => setExpenseForm({ ...expenseForm, unitId: (e.currentTarget as HTMLSelectElement).value })}>
                <option value="">Common / Property-wide</option>
                {propertyUnits.map((u) => (
                  <option key={u.id} value={u.id}>{u.unit_number} ({u.building_name})</option>
                ))}
              </select>
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="categoryId" className="label">Category *</label>
              <select id="categoryId" className="input" value={expenseForm.categoryId} onChange={(e: Event) => setExpenseForm({ ...expenseForm, categoryId: (e.currentTarget as HTMLSelectElement).value })} required>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="amountPaisa" className="label">Amount (৳) *</label>
              <input id="amountPaisa" type="number" className="input" value={expenseForm.amountPaisa / 100} onChange={(e: Event) => setExpenseForm({ ...expenseForm, amountPaisa: takaInputToPaisa((e.currentTarget as HTMLInputElement).value) })} placeholder="5000" required min="1" step="1" />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="expenseDate" className="label">Date *</label>
              <input id="expenseDate" type="date" className="input" value={expenseForm.expenseDate} onChange={(e: Event) => setExpenseForm({ ...expenseForm, expenseDate: (e.currentTarget as HTMLInputElement).value })} required />
            </div>
            <div className="form-group">
              <label htmlFor="receiptReference" className="label">Receipt Reference</label>
              <input id="receiptReference" type="text" className="input" value={expenseForm.receiptReference} onChange={(e: Event) => setExpenseForm({ ...expenseForm, receiptReference: (e.currentTarget as HTMLInputElement).value })} placeholder="REC-12345" />
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="description" className="label">Description *</label>
            <textarea id="description" className="input" rows={3} value={expenseForm.description} onChange={(e: Event) => setExpenseForm({ ...expenseForm, description: (e.currentTarget as HTMLTextAreaElement).value })} placeholder="Description of expense..." required />
          </div>
          <div className="form-actions">
            <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">{editingExpense ? 'Update' : 'Record'}</button>
          </div>
        </form>
      </Modal>

      {/* Category Modal */}
      <Modal isOpen={showCategoryModal} onClose={() => setShowCategoryModal(false)} title="Expense Categories">
        <div className="space-y-4">
          <div className="form-group">
            <label htmlFor="categoryName" className="label">New Category</label>
            <input id="categoryName" type="text" className="input" value={categoryName} onChange={(e: Event) => setCategoryName((e.currentTarget as HTMLInputElement).value)} placeholder="e.g., Maintenance, Repairs" />
          </div>
          <div className="border-t border-ink-200 pt-4 dark:border-ink-800">
            <h4 className="mb-2 text-[13px] font-semibold text-ink-900 dark:text-white">Existing categories</h4>
            <ul className="max-h-40 space-y-1.5 overflow-y-auto">
              {categories.map((cat) => (
                <li key={cat.id} className="flex items-center justify-between rounded-lg bg-ink-50 px-3 py-2 text-[13px] dark:bg-ink-800">
                  <span>{cat.name}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="form-actions">
            <button type="button" onClick={() => setShowCategoryModal(false)} className="btn-secondary">Close</button>
            <button type="button" onClick={handleCreateCategory} className="btn-primary" disabled={!categoryName.trim()}>Add Category</button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={!!showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(null)}
        onConfirm={() => handleDelete(showDeleteConfirm!)}
        title="Void Expense"
        message="Are you sure you want to void this expense? This action cannot be undone."
        confirmText="Void"
        confirmClass="btn-danger"
      />
    </div>
  );
}

// Icons
function PlusIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>;
}

function TagIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" /></svg>;
}

function EditIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>;
}

function BanIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>;
}

function ReceiptIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" /></svg>;
}