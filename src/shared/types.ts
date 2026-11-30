export type OrganizationType = 'individual_landlord' | 'property_management_company';

export type UserRole = 'admin' | 'property_manager' | 'accountant' | 'staff' | 'owner';

export type MembershipStatus = 'active' | 'invited' | 'suspended';

export type PropertyType = 'residential' | 'commercial' | 'mixed';

export type PropertyStatus = 'active' | 'inactive' | 'under_construction';

export type UnitType = 'apartment' | 'office' | 'shop' | 'warehouse' | 'other';

export type OccupancyStatus = 'vacant' | 'occupied' | 'maintenance';

export type AgreementStatus = 'active' | 'expired' | 'terminated' | 'pending';

export type InvoiceStatus = 'draft' | 'issued' | 'paid' | 'partial' | 'overdue' | 'void';

export type PaymentStatus = 'posted' | 'reversed';

export type PaymentMethod = 'cash' | 'bank' | 'bkash' | 'nagad' | 'other';

export type ExpenseStatus = 'recorded' | 'voided';

export interface Organization {
  id: string;
  name: string;
  type: OrganizationType;
  created_at: string;
  updated_at: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  password_hash: string;
  created_at: string;
  updated_at: string;
}

export interface OrganizationMember {
  id: string;
  organization_id: string;
  user_id: string;
  role: UserRole;
  status: MembershipStatus;
  created_at: string;
  updated_at: string;
}

export interface PropertyOwner {
  id: string;
  organization_id: string;
  name: string;
  phone: string;
  email?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface Property {
  id: string;
  organization_id: string;
  owner_id: string;
  name: string;
  property_type: PropertyType;
  address: string;
  status: PropertyStatus;
  created_at: string;
  updated_at: string;
}

export interface Building {
  id: string;
  organization_id: string;
  property_id: string;
  name: string;
  address?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface Floor {
  id: string;
  organization_id: string;
  building_id: string;
  floor_label: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface RentalUnit {
  id: string;
  organization_id: string;
  floor_id: string;
  unit_number: string;
  unit_type: UnitType;
  monthly_rent_paisa: number;
  security_deposit_paisa: number;
  occupancy_status: OccupancyStatus;
  created_at: string;
  updated_at: string;
}

export interface Tenant {
  id: string;
  organization_id: string;
  name: string;
  phone: string;
  email?: string;
  id_reference?: string;
  emergency_contact?: string;
  status: 'active' | 'inactive' | 'moved_out';
  created_at: string;
  updated_at: string;
}

export interface RentalAgreement {
  id: string;
  organization_id: string;
  unit_id: string;
  tenant_id: string;
  start_date: string;
  end_date?: string;
  monthly_rent_paisa: number;
  security_deposit_paisa: number;
  rent_due_day: number;
  billing_day: number;
  status: AgreementStatus;
  terms?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface RentInvoice {
  id: string;
  organization_id: string;
  agreement_id: string;
  billing_period_start: string;
  billing_period_end: string;
  issue_date: string;
  due_date: string;
  rent_amount_paisa: number;
  additional_charges_paisa: number;
  discount_paisa: number;
  total_paisa: number;
  status: InvoiceStatus;
  created_at: string;
  updated_at: string;
}

export interface Payment {
  id: string;
  organization_id: string;
  tenant_id: string;
  invoice_id: string | null;
  amount_paisa: number;
  payment_method: PaymentMethod;
  transaction_reference?: string;
  paid_at: string;
  status: PaymentStatus;
  recorded_by: string;
  created_at: string;
}

export interface ExpenseCategory {
  id: string;
  organization_id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface Expense {
  id: string;
  organization_id: string;
  property_id: string;
  unit_id: string | null;
  category_id: string;
  amount_paisa: number;
  expense_date: string;
  description: string;
  receipt_reference?: string;
  status: ExpenseStatus;
  recorded_by: string;
  created_at: string;
}

export interface Notification {
  id: string;
  organization_id: string;
  recipient_user_id: string | null;
  type: string;
  title: string;
  body: string;
  read_at?: string;
  created_at: string;
}

export interface AuditLog {
  id: string;
  organization_id: string;
  actor_user_id: string;
  entity_type: string;
  entity_id: string;
  action: string;
  before_json?: string;
  after_json?: string;
  created_at: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  organization_id: string;
  role: UserRole;
}

export interface SessionData {
  user: AuthUser;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface DashboardMetrics {
  totalProperties: number;
  totalBuildings: number;
  totalUnits: number;
  occupiedUnits: number;
  vacantUnits: number;
  occupancyRate: number;
  rentExpected: number;
  rentBilled: number;
  paymentsCollected: number;
  outstandingBalance: number;
  expenses: number;
  netOperatingIncome: number;
}

export interface ReportFilters {
  organizationId: string;
  ownerId?: string;
  propertyId?: string;
  startDate: string;
  endDate: string;
}