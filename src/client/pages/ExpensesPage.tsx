import { useState, useEffect } from 'preact/hooks';
import { expenseApi, propertyApi, unitApi } from '../utils/api';
import { formatCurrency, formatDate, getCurrentDateInDhaka, takaInputToPaisa } from '../../shared/utils';
import { showToast } from '../components/Toaster';
import { PageSkeleton } from '../components/LoadingSpinner';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';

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

export function ExpensesPage() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [units, setUnits] = useState<UnitOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ propertyId: '', categoryId: '', startDate: '', endDate: '' });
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

  const loadData = async () => {
    try {
      setLoading(true);
      const [expensesRes, categoriesRes, propertiesRes, unitsRes] = await Promise.all([
        expenseApi.list(filters),
        expenseApi.getCategories(),
        propertyApi.list(),
        unitApi.list(),
      ]);
      if (expensesRes.success) setExpenses(expensesRes.data.expenses);
      if (categoriesRes.success) setCategories(categoriesRes.data.categories);
      if (propertiesRes.success) setProperties(propertiesRes.data.properties);
      if (unitsRes.success) setUnits(unitsRes.data.units);
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to load data', message: error.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filters.propertyId, filters.categoryId, filters.startDate, filters.endDate]);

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
          loadData();
        }
      } else {
        const res = await expenseApi.create(data);
        if (res.success) {
          showToast({ type: 'success', title: 'Expense recorded' });
          loadData();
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
        loadData();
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
        loadData();
        setCategoryName('');
        setShowCategoryModal(false);
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to create category', message: error.message });
    }
  };

  const propertyUnits = units.filter((u) => u.property_id === expenseForm.propertyId);

  if (loading) return <PageSkeleton variant="expenses" />;

  return (
    <div className="space-y-6">
      <div className="page-header flex flex-col sm:flex-row sm:items-center gap-4">
        <h1 className="page-title">Expenses</h1>
        <div className="flex gap-2">
          <button onClick={openCreateModal} className="btn-primary">
            <PlusIcon className="w-5 h-5 mr-2" /> Record Expense
          </button>
          <button onClick={() => setShowCategoryModal(true)} className="btn-secondary">
            <TagIcon className="w-5 h-5 mr-2" /> Categories
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="form-group">
            <label htmlFor="propertyId" className="label">Property</label>
            <select id="propertyId" className="input" value={filters.propertyId} onChange={(e: Event) => setFilters({ ...filters, propertyId: (e.currentTarget as HTMLSelectElement).value })}>
              <option value="">All Properties</option>
              {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="categoryId" className="label">Category</label>
            <select id="categoryId" className="input" value={filters.categoryId} onChange={(e: Event) => setFilters({ ...filters, categoryId: (e.currentTarget as HTMLSelectElement).value })}>
              <option value="">All Categories</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="startDate" className="label">From</label>
            <input id="startDate" type="date" className="input" value={filters.startDate} onChange={(e: Event) => setFilters({ ...filters, startDate: (e.currentTarget as HTMLInputElement).value })} />
          </div>
          <div className="form-group">
            <label htmlFor="endDate" className="label">To</label>
            <input id="endDate" type="date" className="input" value={filters.endDate} onChange={(e: Event) => setFilters({ ...filters, endDate: (e.currentTarget as HTMLInputElement).value })} />
          </div>
        </div>
      </div>

      {/* Expenses Table */}
      <div className="card">
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Property</th>
                <th>Unit</th>
                <th>Category</th>
                <th>Amount</th>
                <th>Description</th>
                <th>Reference</th>
                <th>Status</th>
                <th className="w-16">Actions</th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((expense) => (
                <tr key={expense.id}>
                  <td>{formatDate(expense.expense_date)}</td>
                  <td className="font-medium">{expense.property_name}</td>
                  <td>{expense.unit_number || '-'}</td>
                  <td><span className="badge badge-info">{expense.category_name}</span></td>
                  <td className="font-medium">{formatCurrency(expense.amount_paisa)}</td>
                  <td className="max-w-xs truncate">{expense.description}</td>
                  <td>{expense.receipt_reference || '-'}</td>
                  <td><span className={`badge ${expense.status === 'recorded' ? 'badge-success' : 'badge-danger'}`}>{expense.status}</span></td>
                  <td>
                    <div className="flex items-center gap-1">
                      <button onClick={() => openEditModal(expense)} className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Edit">
                        <EditIcon className="w-4 h-4 text-gray-400" />
                      </button>
                      {expense.status === 'recorded' && (
                        <button onClick={() => setShowDeleteConfirm(expense.id)} className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-red-500" aria-label="Void" title="Void">
                          <BanIcon className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {expenses.length === 0 && (
                <tr>
                  <td colSpan={9} className="text-center py-12 text-gray-500 dark:text-gray-400">
                    No expenses found. Click "Record Expense" to create one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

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
          <div className="flex justify-end gap-3 pt-4">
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
          <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
            <h4 className="font-medium mb-2">Existing Categories</h4>
            <ul className="space-y-2 max-h-40 overflow-y-auto">
              {categories.map((cat) => (
                <li key={cat.id} className="flex items-center justify-between p-2 bg-gray-50 dark:bg-gray-800 rounded">
                  <span>{cat.name}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <button onClick={() => setShowCategoryModal(false)} className="btn-secondary">Close</button>
            <button onClick={handleCreateCategory} className="btn-primary" disabled={!categoryName.trim()}>Add Category</button>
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