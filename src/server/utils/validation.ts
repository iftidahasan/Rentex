import { z } from 'zod';
import type {
  OrganizationType,
  UserRole,
  MembershipStatus,
  PropertyType,
  PropertyStatus,
  UnitType,
  OccupancyStatus,
  AgreementStatus,
  InvoiceStatus,
  PaymentStatus,
  PaymentMethod,
  ExpenseStatus,
} from '../../shared/types.js';

export const organizationSchema = z.object({
  name: z.string().min(2).max(100),
  type: z.enum(['individual_landlord', 'property_management_company']),
});

export const userRegistrationSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().optional(),
  password: z.string().min(8),
  organizationName: z.string().min(2).max(100),
  organizationType: z.enum(['individual_landlord', 'property_management_company']),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const memberInviteSchema = z.object({
  email: z.string().email(),
  role: z.enum(['admin', 'property_manager', 'accountant', 'staff', 'owner']),
});

export const memberUpdateSchema = z.object({
  role: z.enum(['admin', 'property_manager', 'accountant', 'staff', 'owner']).optional(),
  status: z.enum(['active', 'invited', 'suspended']).optional(),
});

export const propertyOwnerSchema = z.object({
  name: z.string().min(2).max(100),
  phone: z.string().min(10).max(20),
  email: z.string().email().optional().or(z.literal('')),
  notes: z.string().optional(),
});

export const propertySchema = z.object({
  ownerId: z.string().uuid(),
  name: z.string().min(2).max(100),
  propertyType: z.enum(['residential', 'commercial', 'mixed']),
  address: z.string().min(5).max(200),
  status: z.enum(['active', 'inactive', 'under_construction']).default('active'),
});

export const buildingSchema = z.object({
  propertyId: z.string().uuid(),
  name: z.string().min(2).max(100),
  address: z.string().optional(),
  notes: z.string().optional(),
});

export const floorSchema = z.object({
  buildingId: z.string().uuid(),
  floorLabel: z.string().min(1).max(50),
  sortOrder: z.number().int().min(0).default(0),
});

export const rentalUnitSchema = z.object({
  floorId: z.string().uuid(),
  unitNumber: z.string().min(1).max(20),
  unitType: z.enum(['apartment', 'office', 'shop', 'warehouse', 'other']),
  monthlyRentPaisa: z.number().int().min(0),
  securityDepositPaisa: z.number().int().min(0).default(0),
});

export const tenantSchema = z.object({
  name: z.string().min(2).max(100),
  phone: z.string().min(10).max(20),
  email: z.string().email().optional().or(z.literal('')),
  idReference: z.string().optional(),
  emergencyContact: z.string().optional(),
});

export const rentalAgreementSchema = z.object({
  unitId: z.string().uuid(),
  tenantId: z.string().uuid(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  monthlyRentPaisa: z.number().int().min(0),
  securityDepositPaisa: z.number().int().min(0).default(0),
  rentDueDay: z.number().int().min(1).max(31),
  billingDay: z.number().int().min(1).max(31).default(1),
  terms: z.string().optional(),
  notes: z.string().optional(),
});

export const rentInvoiceGenerationSchema = z.object({
  billingPeriodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  billingPeriodEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  agreementIds: z.array(z.string().uuid()).min(1),
});

export const paymentSchema = z.object({
  tenantId: z.string().uuid(),
  invoiceId: z.string().uuid(),
  amountPaisa: z.number().int().min(1),
  paymentMethod: z.enum(['cash', 'bank', 'bkash', 'nagad', 'other']),
  transactionReference: z.string().optional(),
  paidAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  idempotencyKey: z.string().min(1).max(128).optional(),
});

export const paymentReverseSchema = z.object({
  paymentId: z.string().uuid(),
});

export const expenseCategorySchema = z.object({
  name: z.string().min(2).max(50),
});

export const expenseSchema = z.object({
  propertyId: z.string().uuid(),
  unitId: z.string().uuid().optional().nullable(),
  categoryId: z.string().uuid(),
  amountPaisa: z.number().int().min(1),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  description: z.string().min(2).max(500),
  receiptReference: z.string().optional(),
});

export const reportFiltersSchema = z.object({
  organizationId: z.string().uuid(),
  ownerId: z.string().uuid().optional(),
  propertyId: z.string().uuid().optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const paginationSchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
});

export type OrganizationInput = z.infer<typeof organizationSchema>;
export type UserRegistrationInput = z.infer<typeof userRegistrationSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type MemberInviteInput = z.infer<typeof memberInviteSchema>;
export type MemberUpdateInput = z.infer<typeof memberUpdateSchema>;
export type PropertyOwnerInput = z.infer<typeof propertyOwnerSchema>;
export type PropertyInput = z.infer<typeof propertySchema>;
export type BuildingInput = z.infer<typeof buildingSchema>;
export type FloorInput = z.infer<typeof floorSchema>;
export type RentalUnitInput = z.infer<typeof rentalUnitSchema>;
export type TenantInput = z.infer<typeof tenantSchema>;
export type RentalAgreementInput = z.infer<typeof rentalAgreementSchema>;
export type RentInvoiceGenerationInput = z.infer<typeof rentInvoiceGenerationSchema>;
export type PaymentInput = z.infer<typeof paymentSchema>;
export type PaymentReverseInput = z.infer<typeof paymentReverseSchema>;
export type ExpenseCategoryInput = z.infer<typeof expenseCategorySchema>;
export type ExpenseInput = z.infer<typeof expenseSchema>;
export type ReportFiltersInput = z.infer<typeof reportFiltersSchema>;
export type PaginationInput = z.infer<typeof paginationSchema>;