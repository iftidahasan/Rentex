import type { ApiResponse } from '../../shared/types';

const API_BASE = '/api';

async function request<T = ApiResponse<any>>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE}${endpoint}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    credentials: 'include',
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Request failed');
  }

  return data;
}

export const api = {
  get: <T = ApiResponse<any>>(endpoint: string) => request<T>(endpoint, { method: 'GET' }),
  post: <T = ApiResponse<any>>(endpoint: string, body: unknown) => request<T>(endpoint, { method: 'POST', body: JSON.stringify(body) }),
  patch: <T = ApiResponse<any>>(endpoint: string, body: unknown) => request<T>(endpoint, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: <T = ApiResponse<any>>(endpoint: string) => request<T>(endpoint, { method: 'DELETE' }),
};

// Auth
export const authApi = {
  register: (data: { name: string; email: string; phone?: string; password: string; organizationName: string; organizationType: 'individual_landlord' | 'property_management_company' }) =>
    api.post('/auth/register', data),
  login: (email: string, password: string) => api.post('/auth/login', { email, password }),
  logout: () => api.post('/auth/logout', {}),
  me: () => api.get('/auth/me'),
  organizations: () => api.get('/auth/organizations'),
  switchOrganization: (organizationId: string) => api.post('/auth/switch-organization', { organizationId }),
};

// Organizations
export const organizationApi = {
  getCurrent: () => api.get('/organizations/current'),
  getMembers: () => api.get('/organizations/members'),
  inviteMember: (data: { email: string; role: string }) => api.post('/organizations/members', data),
  updateMember: (memberId: string, data: { role?: string; status?: string }) => api.patch(`/organizations/members/${memberId}`, data),
  removeMember: (memberId: string) => api.delete(`/organizations/members/${memberId}`),
};

// Property Owners
export const ownerApi = {
  list: () => api.get('/owners'),
  create: (data: { name: string; phone: string; email?: string; notes?: string }) => api.post('/owners', data),
  update: (ownerId: string, data: Partial<{ name: string; phone: string; email?: string; notes?: string }>) => api.patch(`/owners/${ownerId}`, data),
  delete: (ownerId: string) => api.delete(`/owners/${ownerId}`),
};

// Properties
export const propertyApi = {
  list: (params?: { ownerId?: string; status?: string }) => {
    const query = new URLSearchParams();
    if (params?.ownerId) query.set('ownerId', params.ownerId);
    if (params?.status) query.set('status', params.status);
    return api.get(`/properties${query.toString() ? `?${query}` : ''}`);
  },
  get: (propertyId: string) => api.get(`/properties/${propertyId}`),
  create: (data: { ownerId: string; name: string; propertyType: string; address: string; status?: string }) => api.post('/properties', data),
  update: (propertyId: string, data: Partial<{ ownerId: string; name: string; propertyType: string; address: string; status: string }>) => api.patch(`/properties/${propertyId}`, data),
  delete: (propertyId: string) => api.delete(`/properties/${propertyId}`),
};

// Buildings
export const buildingApi = {
  list: (propertyId?: string) => api.get(`/buildings${propertyId ? `?propertyId=${propertyId}` : ''}`),
  create: (data: { propertyId: string; name: string; address?: string; notes?: string }) => api.post('/buildings', data),
  update: (buildingId: string, data: Partial<{ propertyId: string; name: string; address?: string; notes?: string }>) => api.patch(`/buildings/${buildingId}`, data),
  delete: (buildingId: string) => api.delete(`/buildings/${buildingId}`),
};

// Floors
export const floorApi = {
  list: (buildingId?: string) => api.get(`/floors${buildingId ? `?buildingId=${buildingId}` : ''}`),
  create: (data: { buildingId: string; floorLabel: string; sortOrder?: number }) => api.post('/floors', data),
  update: (floorId: string, data: Partial<{ buildingId: string; floorLabel: string; sortOrder: number }>) => api.patch(`/floors/${floorId}`, data),
  delete: (floorId: string) => api.delete(`/floors/${floorId}`),
};

// Rental Units
export const unitApi = {
  list: (params?: { floorId?: string; buildingId?: string; propertyId?: string; status?: string }) => {
    const query = new URLSearchParams();
    if (params?.floorId) query.set('floorId', params.floorId);
    if (params?.buildingId) query.set('buildingId', params.buildingId);
    if (params?.propertyId) query.set('propertyId', params.propertyId);
    if (params?.status) query.set('status', params.status);
    return api.get(`/units${query.toString() ? `?${query}` : ''}`);
  },
  create: (data: { floorId: string; unitNumber: string; unitType: string; monthlyRentPaisa: number; securityDepositPaisa?: number }) => api.post('/units', data),
  update: (unitId: string, data: Partial<{ floorId: string; unitNumber: string; unitType: string; monthlyRentPaisa: number; securityDepositPaisa: number; occupancyStatus: string }>) => api.patch(`/units/${unitId}`, data),
  delete: (unitId: string) => api.delete(`/units/${unitId}`),
  getVacant: () => api.get('/units/vacant'),
};

// Tenants
export const tenantApi = {
  list: (params?: { status?: string; search?: string }) => {
    const query = new URLSearchParams();
    if (params?.status) query.set('status', params.status);
    if (params?.search) query.set('search', params.search);
    return api.get(`/tenants${query.toString() ? `?${query}` : ''}`);
  },
  get: (tenantId: string) => api.get(`/tenants/${tenantId}`),
  create: (data: { name: string; phone: string; email?: string; idReference?: string; emergencyContact?: string }) => api.post('/tenants', data),
  update: (tenantId: string, data: Partial<{ name: string; phone: string; email?: string; idReference?: string; emergencyContact?: string; status: string }>) => api.patch(`/tenants/${tenantId}`, data),
  onboard: (data: {
    tenantId?: string;
    tenant?: { name: string; phone: string; email?: string | null; idReference?: string | null; emergencyContact?: string | null };
    unitId: string;
    startDate: string;
    endDate?: string | null;
    monthlyRentPaisa: number;
    securityDepositPaisa: number;
    rentDueDay: number;
    billingDay?: number;
    terms?: string | null;
    notes?: string | null;
    depositDuePaisa: number;
    depositReceivedPaisa?: number;
    depositPaymentMethod?: 'cash' | 'bank' | 'bkash' | 'nagad' | 'other';
    depositTransactionRef?: string | null;
  }) => api.post('/tenants/onboard', data),
};

// Rental Agreements
export const agreementApi = {
  list: (params?: { status?: string; unitId?: string; tenantId?: string }) => {
    const query = new URLSearchParams();
    if (params?.status) query.set('status', params.status);
    if (params?.unitId) query.set('unitId', params.unitId);
    if (params?.tenantId) query.set('tenantId', params.tenantId);
    return api.get(`/agreements${query.toString() ? `?${query}` : ''}`);
  },
  get: (agreementId: string) => api.get(`/agreements/${agreementId}`),
  create: (data: { unitId: string; tenantId: string; startDate: string; endDate?: string; monthlyRentPaisa: number; securityDepositPaisa?: number; rentDueDay: number; billingDay?: number; terms?: string; notes?: string }) => api.post('/agreements', data),
  update: (agreementId: string, data: Partial<{ unitId: string; tenantId: string; startDate: string; endDate?: string; monthlyRentPaisa: number; securityDepositPaisa: number; rentDueDay: number; billingDay: number; status: string; terms?: string; notes?: string }>) => api.patch(`/agreements/${agreementId}`, data),
};

// Rent Invoices
export const invoiceApi = {
  list: (params?: { status?: string; agreementId?: string; tenantId?: string; startDate?: string; endDate?: string; page?: number; pageSize?: number }) => {
    const query = new URLSearchParams();
    if (params?.status) query.set('status', params.status);
    if (params?.agreementId) query.set('agreementId', params.agreementId);
    if (params?.tenantId) query.set('tenantId', params.tenantId);
    if (params?.startDate) query.set('startDate', params.startDate);
    if (params?.endDate) query.set('endDate', params.endDate);
    if (params?.page) query.set('page', params.page.toString());
    if (params?.pageSize) query.set('pageSize', params.pageSize.toString());
    return api.get(`/invoices${query.toString() ? `?${query}` : ''}`);
  },
  get: (invoiceId: string) => api.get(`/invoices/${invoiceId}`),
  void: (invoiceId: string) => api.post(`/invoices/${invoiceId}/void`, {}),
  generate: (data: { billingPeriodStart: string; billingPeriodEnd: string; agreementIds: string[] }) => api.post('/invoices/generate', data),
  preview: (data: { billingPeriodStart: string; billingPeriodEnd: string; agreementIds: string[] }) => api.post('/invoices/preview', data),
};

// Payments
export const paymentApi = {
  list: (params?: { tenantId?: string; invoiceId?: string; status?: string; startDate?: string; endDate?: string; page?: number; pageSize?: number }) => {
    const query = new URLSearchParams();
    if (params?.tenantId) query.set('tenantId', params.tenantId);
    if (params?.invoiceId) query.set('invoiceId', params.invoiceId);
    if (params?.status) query.set('status', params.status);
    if (params?.startDate) query.set('startDate', params.startDate);
    if (params?.endDate) query.set('endDate', params.endDate);
    if (params?.page) query.set('page', params.page.toString());
    if (params?.pageSize) query.set('pageSize', params.pageSize.toString());
    return api.get(`/payments${query.toString() ? `?${query}` : ''}`);
  },
  create: (data: { tenantId: string; invoiceId: string; amountPaisa: number; paymentMethod: string; transactionReference?: string; paidAt: string; idempotencyKey?: string }) => api.post('/payments', data),
  reverse: (paymentId: string) => api.post('/payments/reverse', { paymentId }),
};

// Expenses
export const expenseApi = {
  getCategories: () => api.get('/expense-categories'),
  createCategory: (name: string) => api.post('/expense-categories', { name }),
  list: (params?: { propertyId?: string; unitId?: string; categoryId?: string; startDate?: string; endDate?: string; page?: number; pageSize?: number }) => {
    const query = new URLSearchParams();
    if (params?.propertyId) query.set('propertyId', params.propertyId);
    if (params?.unitId) query.set('unitId', params.unitId);
    if (params?.categoryId) query.set('categoryId', params.categoryId);
    if (params?.startDate) query.set('startDate', params.startDate);
    if (params?.endDate) query.set('endDate', params.endDate);
    if (params?.page) query.set('page', params.page.toString());
    if (params?.pageSize) query.set('pageSize', params.pageSize.toString());
    return api.get(`/expenses${query.toString() ? `?${query}` : ''}`);
  },
  create: (data: { propertyId: string; unitId?: string | null; categoryId: string; amountPaisa: number; expenseDate: string; description: string; receiptReference?: string }) => api.post('/expenses', data),
  update: (expenseId: string, data: Partial<{ status: string; amountPaisa: number; description: string; expenseDate: string }>) => api.patch(`/expenses/${expenseId}`, data),
};

// Reports
export const reportApi = {
  getCombinedDashboard: (params?: { propertyId?: string; buildingId?: string; floorId?: string; startDate?: string; endDate?: string }) => {
    const query = new URLSearchParams();
    if (params?.propertyId) query.set('propertyId', params.propertyId);
    if (params?.buildingId) query.set('buildingId', params.buildingId);
    if (params?.floorId) query.set('floorId', params.floorId);
    if (params?.startDate) query.set('startDate', params.startDate);
    if (params?.endDate) query.set('endDate', params.endDate);
    return api.get(`/dashboard/combined${query.toString() ? `?${query}` : ''}`);
  },
  getDashboardMetrics: (startDate?: string, endDate?: string) => {
    const query = new URLSearchParams();
    if (startDate) query.set('startDate', startDate);
    if (endDate) query.set('endDate', endDate);
    return api.get(`/dashboard/metrics${query.toString() ? `?${query}` : ''}`);
  },
  getPropertyReport: (params: { ownerId?: string; propertyId?: string; startDate: string; endDate: string }) => {
    const query = new URLSearchParams();
    if (params.ownerId) query.set('ownerId', params.ownerId);
    if (params.propertyId) query.set('propertyId', params.propertyId);
    query.set('startDate', params.startDate);
    query.set('endDate', params.endDate);
    return api.get(`/reports/property?${query}`);
  },
  getTenantReport: (params: { propertyId?: string; startDate: string; endDate: string }) => {
    const query = new URLSearchParams();
    if (params.propertyId) query.set('propertyId', params.propertyId);
    query.set('startDate', params.startDate);
    query.set('endDate', params.endDate);
    return api.get(`/reports/tenant?${query}`);
  },
  getMonthlyReport: (year?: number, propertyId?: string) => {
    const query = new URLSearchParams();
    if (year) query.set('year', year.toString());
    if (propertyId) query.set('propertyId', propertyId);
    return api.get(`/reports/monthly?${query}`);
  },
  getOwnerStatement: (params: { ownerId: string; startDate: string; endDate: string }) => {
    const query = new URLSearchParams();
    query.set('ownerId', params.ownerId);
    query.set('startDate', params.startDate);
    query.set('endDate', params.endDate);
    return api.get(`/reports/owner-statement?${query}`);
  },
  getOccupancyDashboard: (params?: { propertyId?: string; buildingId?: string; floorId?: string; status?: string }) => {
    const query = new URLSearchParams();
    if (params?.propertyId) query.set('propertyId', params.propertyId);
    if (params?.buildingId) query.set('buildingId', params.buildingId);
    if (params?.floorId) query.set('floorId', params.floorId);
    if (params?.status) query.set('status', params.status);
    return api.get(`/dashboard/occupancy${query.toString() ? `?${query}` : ''}`);
  },
};

// Reminders
export const reminderApi = {
  getContext: (invoiceId: string) => api.get(`/invoices/${invoiceId}/reminder-context`),
  getHistory: (invoiceId: string) => api.get(`/invoices/${invoiceId}/reminders`),
  sendWhatsApp: (invoiceId: string, data: { language: 'en' | 'bn'; messageText: string }) =>
    api.post(`/invoices/${invoiceId}/reminders/whatsapp`, data),
};