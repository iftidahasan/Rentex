import type { OrganizationType, UserRole, PropertyType, PropertyStatus, UnitType, OccupancyStatus, AgreementStatus, InvoiceStatus, PaymentStatus, PaymentMethod, ExpenseStatus } from './types.js';

export const BDT_CURRENCY_SYMBOL = '৳';
export const PAISA_PER_TAKA = 100;
export const DEFAULT_TIMEZONE = 'Asia/Dhaka';
export const DATE_FORMAT = 'yyyy-MM-dd';
export const DATETIME_FORMAT = 'yyyy-MM-dd HH:mm:ss';

export const ORGANIZATION_TYPES: { value: OrganizationType; label: string }[] = [
  { value: 'individual_landlord', label: 'Individual Landlord' },
  { value: 'property_management_company', label: 'Property Management Company' },
];

export const USER_ROLES: { value: UserRole; label: string; description: string }[] = [
  { value: 'admin', label: 'Organization Admin', description: 'Full organization access' },
  { value: 'property_manager', label: 'Property Manager', description: 'Assigned properties only' },
  { value: 'accountant', label: 'Accountant', description: 'Payments, expenses and reports' },
  { value: 'staff', label: 'Staff', description: 'Explicitly assigned permissions' },
  { value: 'owner', label: 'Property Owner', description: 'Limited read-only view' },
];

export const PROPERTY_TYPES: { value: PropertyType; label: string }[] = [
  { value: 'residential', label: 'Residential' },
  { value: 'commercial', label: 'Commercial' },
  { value: 'mixed', label: 'Mixed Use' },
];

export const PROPERTY_STATUSES: { value: PropertyStatus; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'under_construction', label: 'Under Construction' },
];

export const UNIT_TYPES: { value: UnitType; label: string }[] = [
  { value: 'apartment', label: 'Apartment' },
  { value: 'office', label: 'Office' },
  { value: 'shop', label: 'Shop' },
  { value: 'warehouse', label: 'Warehouse' },
  { value: 'other', label: 'Other' },
];

export const OCCUPANCY_STATUSES: { value: OccupancyStatus; label: string }[] = [
  { value: 'vacant', label: 'Vacant' },
  { value: 'occupied', label: 'Occupied' },
  { value: 'maintenance', label: 'Maintenance' },
];

export const AGREEMENT_STATUSES: { value: AgreementStatus; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'expired', label: 'Expired' },
  { value: 'terminated', label: 'Terminated' },
  { value: 'pending', label: 'Pending' },
];

export const INVOICE_STATUSES: { value: InvoiceStatus; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'issued', label: 'Issued' },
  { value: 'paid', label: 'Paid' },
  { value: 'partial', label: 'Partial' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'void', label: 'Void' },
];

export const PAYMENT_STATUSES: { value: PaymentStatus; label: string }[] = [
  { value: 'posted', label: 'Posted' },
  { value: 'reversed', label: 'Reversed' },
];

export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'bank', label: 'Bank Transfer' },
  { value: 'bkash', label: 'bKash' },
  { value: 'nagad', label: 'Nagad' },
  { value: 'other', label: 'Other' },
];

export const EXPENSE_STATUSES: { value: ExpenseStatus; label: string }[] = [
  { value: 'recorded', label: 'Recorded' },
  { value: 'voided', label: 'Voided' },
];

export const DEFAULT_EXPENSE_CATEGORIES = [
  'Maintenance',
  'Repairs',
  'Utilities',
  'Property Tax',
  'Insurance',
  'Management Fees',
  'Cleaning',
  'Security',
  'Legal',
  'Other',
];

export const SESSION_COOKIE_NAME = 'rentex_session';
export const SESSION_SECRET_KEY = 'RENT_EX_SESSION_SECRET';
export const CSRF_HEADER_NAME = 'x-csrf-token';

export const PAGINATION_DEFAULT_PAGE = 1;
export const PAGINATION_DEFAULT_SIZE = 20;
export const PAGINATION_MAX_SIZE = 100;