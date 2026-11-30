import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { getDatabase } from '../db/database.js';
import { requireOrgAccess, requireRole } from '../utils/auth.js';
import {
  getCurrentDateInDhaka,
  getDhakaDaysAgo,
  getDhakaMonthRange,
} from '../../shared/utils.js';
import type { DashboardMetrics } from '../../shared/types.js';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export async function reportRoutes(app: FastifyInstance) {
  // ========== Combined Dashboard (Analytics + Occupancy Explorer) ==========
  app.get('/api/dashboard/combined', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const db = getDatabase();

    const query = z.object({
      propertyId: z.string().uuid().optional(),
      buildingId: z.string().uuid().optional(),
      floorId: z.string().uuid().optional(),
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    }).parse(request.query);

    const endDate = query.endDate || getCurrentDateInDhaka();
    const startDate = query.startDate || getDhakaDaysAgo(30);

    // --- Portfolio KPIs ---
    const propertyCount = db.prepare('SELECT COUNT(*) as count FROM properties WHERE organization_id = ? AND status = ?')
      .get(user.organization_id, 'active') as { count: number };
    const buildingCount = db.prepare('SELECT COUNT(*) as count FROM buildings WHERE organization_id = ?')
      .get(user.organization_id) as { count: number };
    const unitCount = db.prepare('SELECT COUNT(*) as count FROM rental_units WHERE organization_id = ?')
      .get(user.organization_id) as { count: number };
    const occupiedCount = db.prepare('SELECT COUNT(*) as count FROM rental_units WHERE organization_id = ? AND occupancy_status = ?')
      .get(user.organization_id, 'occupied') as { count: number };
    const vacantCount = db.prepare('SELECT COUNT(*) as count FROM rental_units WHERE organization_id = ? AND occupancy_status = ?')
      .get(user.organization_id, 'vacant') as { count: number };
    const maintenanceCount = db.prepare('SELECT COUNT(*) as count FROM rental_units WHERE organization_id = ? AND occupancy_status = ?')
      .get(user.organization_id, 'maintenance') as { count: number };

    const rentExpected = db.prepare(`
      SELECT COALESCE(SUM(ra.monthly_rent_paisa), 0) as total
      FROM rental_agreements ra
      WHERE ra.organization_id = ? AND ra.status = 'active'
    `).get(user.organization_id) as { total: number };

    const rentBilled = db.prepare(`
      SELECT COALESCE(SUM(ri.total_paisa), 0) as total
      FROM rent_invoices ri
      WHERE ri.organization_id = ?
        AND ri.status NOT IN ('draft', 'void')
        AND ri.billing_period_start <= ? AND ri.billing_period_end >= ?
    `).get(user.organization_id, endDate, startDate) as { total: number };

    const paymentsCollected = db.prepare(`
      SELECT COALESCE(SUM(p.amount_paisa), 0) as total
      FROM payments p
      WHERE p.organization_id = ? AND p.status = 'posted' AND p.paid_at >= ? AND p.paid_at <= ?
    `).get(user.organization_id, startDate + ' 00:00:00', endDate + ' 23:59:59') as { total: number };

    const outstanding = db.prepare(`
      SELECT COALESCE(SUM(MAX(ri.total_paisa - COALESCE(paid.paid, 0), 0)), 0) as total
      FROM rent_invoices ri
      LEFT JOIN (
        SELECT invoice_id, COALESCE(SUM(amount_paisa), 0) as paid
        FROM payments
        WHERE status = 'posted'
        GROUP BY invoice_id
      ) paid ON ri.id = paid.invoice_id
      WHERE ri.organization_id = ? AND ri.status IN ('issued', 'partial', 'overdue')
    `).get(user.organization_id) as { total: number };

    const expenses = db.prepare(`
      SELECT COALESCE(SUM(amount_paisa), 0) as total
      FROM expenses
      WHERE organization_id = ? AND status = 'recorded' AND expense_date >= ? AND expense_date <= ?
    `).get(user.organization_id, startDate, endDate) as { total: number };

    const occupancyRate = unitCount.count > 0 ? Math.round((occupiedCount.count / unitCount.count) * 1000) / 10 : 0;
    const collectionRate = rentBilled.total > 0 ? Math.min(100, Math.round((paymentsCollected.total / rentBilled.total) * 100)) : 0;
    const netOperatingIncome = paymentsCollected.total - expenses.total;

    // --- Monthly Trend (12 months) ---
    const monthlyTrend = [] as Array<{ month: number; label: string; billed: number; collected: number; expenses: number }>;
    for (let month = 1; month <= 12; month++) {
      const range = getDhakaMonthRange(Number(endDate.slice(0, 4)), month);
      const billedRow = db.prepare(`
        SELECT COALESCE(SUM(total_paisa), 0) as total
        FROM rent_invoices
        WHERE organization_id = ? AND status NOT IN ('draft', 'void') AND billing_period_start = ?
      `).get(user.organization_id, range.start) as { total: number };
      const collectedRow = db.prepare(`
        SELECT COALESCE(SUM(amount_paisa), 0) as total
        FROM payments
        WHERE organization_id = ? AND status = 'posted' AND paid_at >= ? AND paid_at <= ?
      `).get(user.organization_id, range.start + ' 00:00:00', range.end + ' 23:59:59') as { total: number };
      const expRow = db.prepare(`
        SELECT COALESCE(SUM(amount_paisa), 0) as total
        FROM expenses
        WHERE organization_id = ? AND status = 'recorded' AND expense_date >= ? AND expense_date <= ?
      `).get(user.organization_id, range.start, range.end) as { total: number };

      monthlyTrend.push({
        month,
        label: MONTH_NAMES[month - 1].slice(0, 3),
        billed: billedRow.total,
        collected: collectedRow.total,
        expenses: expRow.total,
      });
    }

    // --- Property Breakdown for occupancy table ---
    const propertyBreakdown = db.prepare(`
      SELECT p.id, p.name, p.property_type,
        COUNT(ru.id) as total_units,
        SUM(CASE WHEN ru.occupancy_status = 'occupied' THEN 1 ELSE 0 END) as occupied_units,
        SUM(CASE WHEN ru.occupancy_status = 'vacant' THEN 1 ELSE 0 END) as vacant_units,
        SUM(CASE WHEN ru.occupancy_status = 'maintenance' THEN 1 ELSE 0 END) as maintenance_units,
        COALESCE(SUM(CASE WHEN ru.occupancy_status = 'occupied' THEN ru.monthly_rent_paisa ELSE 0 END), 0) as active_monthly_rent_paisa
      FROM properties p
      LEFT JOIN buildings b ON b.property_id = p.id
      LEFT JOIN floors f ON f.building_id = b.id
      LEFT JOIN rental_units ru ON ru.floor_id = f.id
      WHERE p.organization_id = ?
      GROUP BY p.id
      ORDER BY p.name
    `).all(user.organization_id);

    // --- Filter Options ---
    const properties = db.prepare(`
      SELECT id, name FROM properties
      WHERE organization_id = ? AND status = 'active'
      ORDER BY name
    `).all(user.organization_id) as Array<{ id: string; name: string }>;

    let buildingWhere = 'WHERE b.organization_id = ?';
    const buildingParams: unknown[] = [user.organization_id];
    if (query.propertyId) {
      buildingWhere += ' AND b.property_id = ?';
      buildingParams.push(query.propertyId);
    }
    const buildings = db.prepare(`
      SELECT b.id, b.name, b.property_id FROM buildings b
      ${buildingWhere}
      ORDER BY b.name
    `).all(...buildingParams) as Array<{ id: string; name: string; property_id: string }>;

    let floorWhere = 'WHERE f.organization_id = ?';
    const floorParams: unknown[] = [user.organization_id];
    if (query.buildingId) {
      floorWhere += ' AND f.building_id = ?';
      floorParams.push(query.buildingId);
    } else if (query.propertyId) {
      floorWhere += ' AND b.property_id = ?';
      floorParams.push(query.propertyId);
    }
    const floors = db.prepare(`
      SELECT f.id, f.floor_label, f.building_id, b.name as building_name
      FROM floors f
      JOIN buildings b ON f.building_id = b.id
      ${floorWhere}
      ORDER BY b.name, f.sort_order
    `).all(...floorParams) as Array<{ id: string; floor_label: string; building_id: string; building_name: string }>;

    // --- Units with full hierarchy (for floor-wise grid) ---
    let unitWhere = 'WHERE ru.organization_id = ?';
    const unitParams: unknown[] = [user.organization_id];

    if (query.floorId) {
      unitWhere += ' AND ru.floor_id = ?';
      unitParams.push(query.floorId);
    } else if (query.buildingId) {
      unitWhere += ' AND f.building_id = ?';
      unitParams.push(query.buildingId);
    } else if (query.propertyId) {
      unitWhere += ' AND p.id = ?';
      unitParams.push(query.propertyId);
    }

    const units = db.prepare(`
      SELECT
        ru.id, ru.unit_number, ru.unit_type, ru.monthly_rent_paisa, ru.security_deposit_paisa, ru.occupancy_status,
        f.id as floor_id, f.floor_label, f.sort_order as floor_order,
        b.id as building_id, b.name as building_name,
        p.id as property_id, p.name as property_name,
        t.id as tenant_id, t.name as tenant_name, t.phone as tenant_phone,
        ra.id as agreement_id, ra.start_date, ra.end_date, ra.rent_due_day,
        -- Check for overdue invoices
        EXISTS(
          SELECT 1 FROM rent_invoices ri
          JOIN payments pymt ON ri.id = pymt.invoice_id
          WHERE ri.agreement_id = ra.id
            AND ri.organization_id = ru.organization_id
            AND ri.status IN ('issued', 'partial', 'overdue')
            AND ri.due_date < ?
            AND (ri.total_paisa - COALESCE((
              SELECT SUM(amount_paisa) FROM payments
              WHERE invoice_id = ri.id AND status = 'posted'
            ), 0)) > 0
        ) as has_overdue
      FROM rental_units ru
      JOIN floors f ON ru.floor_id = f.id
      JOIN buildings b ON f.building_id = b.id
      JOIN properties p ON b.property_id = p.id
      LEFT JOIN rental_agreements ra ON ru.id = ra.unit_id AND ra.status = 'active'
      LEFT JOIN tenants t ON ra.tenant_id = t.id
      ${unitWhere}
      ORDER BY p.name, b.name, f.sort_order, ru.unit_number
    `).all(endDate, ...unitParams) as Array<{
      id: string;
      unit_number: string;
      unit_type: string;
      monthly_rent_paisa: number;
      security_deposit_paisa: number;
      occupancy_status: string;
      floor_id: string;
      floor_label: string;
      floor_order: number;
      building_id: string;
      building_name: string;
      property_id: string;
      property_name: string;
      tenant_id: string | null;
      tenant_name: string | null;
      tenant_phone: string | null;
      agreement_id: string | null;
      start_date: string | null;
      end_date: string | null;
      rent_due_day: number | null;
      has_overdue: number;
    }>;

    // --- Actionable Alerts ---
    // Overdue rent invoices
    const overdueInvoices = db.prepare(`
      SELECT ri.id, ri.due_date, ri.total_paisa, ri.status,
        COALESCE(paid.paid, 0) as paid_paisa,
        MAX(ri.total_paisa - COALESCE(paid.paid, 0), 0) as outstanding_paisa,
        t.name as tenant_name, t.phone as tenant_phone,
        ru.unit_number, b.name as building_name, p.name as property_name,
        ra.rent_due_day
      FROM rent_invoices ri
      JOIN rental_agreements ra ON ri.agreement_id = ra.id
      JOIN tenants t ON ra.tenant_id = t.id
      JOIN rental_units ru ON ra.unit_id = ru.id
      JOIN floors f ON ru.floor_id = f.id
      JOIN buildings b ON f.building_id = b.id
      JOIN properties p ON b.property_id = p.id
      LEFT JOIN (
        SELECT invoice_id, COALESCE(SUM(amount_paisa), 0) as paid
        FROM payments
        WHERE status = 'posted'
        GROUP BY invoice_id
      ) paid ON ri.id = paid.invoice_id
      WHERE ri.organization_id = ? AND ri.status IN ('issued', 'partial', 'overdue')
        AND ri.due_date < ?
        AND (ri.total_paisa - COALESCE(paid.paid, 0)) > 0
      ORDER BY ri.due_date ASC, outstanding_paisa DESC
      LIMIT 10
    `).all(user.organization_id, endDate);

    // Expiring agreements (within 60 days)
    const expiringAgreements = db.prepare(`
      SELECT ra.id, ra.end_date, ra.monthly_rent_paisa,
        t.name as tenant_name, t.phone as tenant_phone,
        ru.unit_number, b.name as building_name, p.name as property_name
      FROM rental_agreements ra
      JOIN tenants t ON ra.tenant_id = t.id
      JOIN rental_units ru ON ra.unit_id = ru.id
      JOIN floors f ON ru.floor_id = f.id
      JOIN buildings b ON f.building_id = b.id
      JOIN properties p ON b.property_id = p.id
      WHERE ra.organization_id = ? AND ra.status = 'active'
        AND ra.end_date IS NOT NULL
        AND ra.end_date <= date(?, '+60 days')
        AND ra.end_date >= ?
      ORDER BY ra.end_date ASC
      LIMIT 10
    `).all(user.organization_id, endDate, endDate);

    // Vacant units count (already have vacantCount)

    return {
      success: true,
      data: {
        kpis: {
          totalProperties: propertyCount.count,
          totalBuildings: buildingCount.count,
          totalUnits: unitCount.count,
          occupiedUnits: occupiedCount.count,
          vacantUnits: vacantCount.count,
          maintenanceUnits: maintenanceCount.count,
          occupancyRate,
          collectionRate,
          rentExpected: rentExpected.total,
          rentBilled: rentBilled.total,
          paymentsCollected: paymentsCollected.total,
          outstandingBalance: outstanding.total,
          expenses: expenses.total,
          netOperatingIncome,
        },
        monthlyTrend,
        propertyBreakdown,
        units,
        filters: {
          properties,
          buildings,
          floors,
          applied: query,
        },
        alerts: {
          overdueInvoices,
          expiringAgreements,
          vacantUnits: vacantCount.count,
        },
        period: { startDate, endDate },
      },
    };
  });

  // ========== Dashboard Metrics & Overview ==========
  app.get('/api/dashboard/metrics', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const db = getDatabase();

    const query = z.object({
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    }).parse(request.query);

    const endDate = query.endDate || getCurrentDateInDhaka();
    const startDate = query.startDate || getDhakaDaysAgo(30);

    const propertyCount = db.prepare('SELECT COUNT(*) as count FROM properties WHERE organization_id = ? AND status = ?')
      .get(user.organization_id, 'active') as { count: number };
    const buildingCount = db.prepare('SELECT COUNT(*) as count FROM buildings WHERE organization_id = ?')
      .get(user.organization_id) as { count: number };
    const unitCount = db.prepare('SELECT COUNT(*) as count FROM rental_units WHERE organization_id = ?')
      .get(user.organization_id) as { count: number };
    const occupiedCount = db.prepare('SELECT COUNT(*) as count FROM rental_units WHERE organization_id = ? AND occupancy_status = ?')
      .get(user.organization_id, 'occupied') as { count: number };
    const vacantCount = db.prepare('SELECT COUNT(*) as count FROM rental_units WHERE organization_id = ? AND occupancy_status = ?')
      .get(user.organization_id, 'vacant') as { count: number };

    const rentExpected = db.prepare(`
      SELECT COALESCE(SUM(ra.monthly_rent_paisa), 0) as total
      FROM rental_agreements ra
      WHERE ra.organization_id = ? AND ra.status = 'active'
    `).get(user.organization_id) as { total: number };

    const rentBilled = db.prepare(`
      SELECT COALESCE(SUM(ri.total_paisa), 0) as total
      FROM rent_invoices ri
      WHERE ri.organization_id = ?
        AND ri.status NOT IN ('draft', 'void')
        AND ri.billing_period_start <= ? AND ri.billing_period_end >= ?
    `).get(user.organization_id, endDate, startDate) as { total: number };

    const paymentsCollected = db.prepare(`
      SELECT COALESCE(SUM(p.amount_paisa), 0) as total
      FROM payments p
      WHERE p.organization_id = ? AND p.status = 'posted' AND p.paid_at >= ? AND p.paid_at <= ?
    `).get(user.organization_id, startDate + ' 00:00:00', endDate + ' 23:59:59') as { total: number };

    const outstanding = db.prepare(`
      SELECT COALESCE(SUM(MAX(ri.total_paisa - COALESCE(paid.paid, 0), 0)), 0) as total
      FROM rent_invoices ri
      LEFT JOIN (
        SELECT invoice_id, COALESCE(SUM(amount_paisa), 0) as paid
        FROM payments
        WHERE status = 'posted'
        GROUP BY invoice_id
      ) paid ON ri.id = paid.invoice_id
      WHERE ri.organization_id = ? AND ri.status IN ('issued', 'partial', 'overdue')
    `).get(user.organization_id) as { total: number };

    const expenses = db.prepare(`
      SELECT COALESCE(SUM(amount_paisa), 0) as total
      FROM expenses
      WHERE organization_id = ? AND status = 'recorded' AND expense_date >= ? AND expense_date <= ?
    `).get(user.organization_id, startDate, endDate) as { total: number };

    const occupancyRate = unitCount.count > 0 ? (occupiedCount.count / unitCount.count) * 100 : 0;
    const netOperatingIncome = paymentsCollected.total - expenses.total;

    const metrics: DashboardMetrics = {
      totalProperties: propertyCount.count,
      totalBuildings: buildingCount.count,
      totalUnits: unitCount.count,
      occupiedUnits: occupiedCount.count,
      vacantUnits: vacantCount.count,
      occupancyRate: Math.round(occupancyRate * 100) / 100,
      rentExpected: rentExpected.total,
      rentBilled: rentBilled.total,
      paymentsCollected: paymentsCollected.total,
      outstandingBalance: outstanding.total,
      expenses: expenses.total,
      netOperatingIncome,
    };

    // Real DB-backed recent activity (latest payments, invoices, expenses)
    const recentPayments = db.prepare(`
      SELECT p.id, 'payment' as kind, t.name as title, p.payment_method as subtitle, p.amount_paisa, p.paid_at as event_date, p.status
      FROM payments p
      JOIN tenants t ON p.tenant_id = t.id
      WHERE p.organization_id = ? AND p.status = 'posted'
      ORDER BY p.paid_at DESC, p.created_at DESC
      LIMIT 5
    `).all(user.organization_id) as Array<Record<string, unknown>>;

    const recentExpenses = db.prepare(`
      SELECT e.id, 'expense' as kind, e.description as title, p.name as subtitle, e.amount_paisa, e.expense_date as event_date, e.status
      FROM expenses e
      JOIN properties p ON e.property_id = p.id
      WHERE e.organization_id = ?
      ORDER BY e.expense_date DESC, e.created_at DESC
      LIMIT 4
    `).all(user.organization_id) as Array<Record<string, unknown>>;

    const recentActivity = [...recentPayments, ...recentExpenses]
      .sort((a, b) => String(b.event_date).localeCompare(String(a.event_date)))
      .slice(0, 7);

    // Top outstanding invoices requiring follow-up
    const dueInvoices = db.prepare(`
      SELECT ri.id, ri.billing_period_start, ri.due_date, ri.total_paisa, ri.status,
        COALESCE(paid.paid, 0) as paid_paisa,
        MAX(ri.total_paisa - COALESCE(paid.paid, 0), 0) as outstanding_paisa,
        t.name as tenant_name, t.phone as tenant_phone,
        ru.unit_number, b.name as building_name, p.name as property_name
      FROM rent_invoices ri
      JOIN rental_agreements ra ON ri.agreement_id = ra.id
      JOIN tenants t ON ra.tenant_id = t.id
      JOIN rental_units ru ON ra.unit_id = ru.id
      JOIN floors f ON ru.floor_id = f.id
      JOIN buildings b ON f.building_id = b.id
      JOIN properties p ON b.property_id = p.id
      LEFT JOIN (
        SELECT invoice_id, COALESCE(SUM(amount_paisa), 0) as paid
        FROM payments
        WHERE status = 'posted'
        GROUP BY invoice_id
      ) paid ON ri.id = paid.invoice_id
      WHERE ri.organization_id = ? AND ri.status IN ('issued', 'partial', 'overdue')
        AND (ri.total_paisa - COALESCE(paid.paid, 0)) > 0
      ORDER BY ri.due_date ASC, outstanding_paisa DESC
      LIMIT 6
    `).all(user.organization_id);

    // Real monthly collection vs billed trend for current Dhaka year
    const currentYear = Number(endDate.slice(0, 4));
    const monthlyTrend = [] as Array<{ month: number; label: string; billed: number; collected: number; expenses: number }>;
    for (let month = 1; month <= 12; month++) {
      const range = getDhakaMonthRange(currentYear, month);
      const billedRow = db.prepare(`
        SELECT COALESCE(SUM(total_paisa), 0) as total
        FROM rent_invoices
        WHERE organization_id = ? AND status NOT IN ('draft', 'void') AND billing_period_start = ?
      `).get(user.organization_id, range.start) as { total: number };
      const collectedRow = db.prepare(`
        SELECT COALESCE(SUM(amount_paisa), 0) as total
        FROM payments
        WHERE organization_id = ? AND status = 'posted' AND paid_at >= ? AND paid_at <= ?
      `).get(user.organization_id, range.start + ' 00:00:00', range.end + ' 23:59:59') as { total: number };
      const expRow = db.prepare(`
        SELECT COALESCE(SUM(amount_paisa), 0) as total
        FROM expenses
        WHERE organization_id = ? AND status = 'recorded' AND expense_date >= ? AND expense_date <= ?
      `).get(user.organization_id, range.start, range.end) as { total: number };

      monthlyTrend.push({
        month,
        label: MONTH_NAMES[month - 1].slice(0, 3),
        billed: billedRow.total,
        collected: collectedRow.total,
        expenses: expRow.total,
      });
    }

    // Property occupancy snapshot
    const propertyBreakdown = db.prepare(`
      SELECT p.id, p.name, p.property_type,
        COUNT(ru.id) as total_units,
        SUM(CASE WHEN ru.occupancy_status = 'occupied' THEN 1 ELSE 0 END) as occupied_units,
        COALESCE(SUM(CASE WHEN ru.occupancy_status = 'occupied' THEN ru.monthly_rent_paisa ELSE 0 END), 0) as active_monthly_rent_paisa
      FROM properties p
      LEFT JOIN buildings b ON b.property_id = p.id
      LEFT JOIN floors f ON f.building_id = b.id
      LEFT JOIN rental_units ru ON ru.floor_id = f.id
      WHERE p.organization_id = ?
      GROUP BY p.id
      ORDER BY p.name
    `).all(user.organization_id);

    return {
      success: true,
      data: {
        metrics,
        period: { startDate, endDate },
        recentActivity,
        dueInvoices,
        monthlyTrend,
        propertyBreakdown,
      },
    };
  });

  // ========== Property Reports ==========
  app.get('/api/reports/property', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const db = getDatabase();

    const query = z.object({
      ownerId: z.string().uuid().optional(),
      propertyId: z.string().uuid().optional(),
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }).parse(request.query);

    let propertyFilter = 'WHERE p.organization_id = ?';
    const params: unknown[] = [user.organization_id];

    if (query.ownerId) {
      propertyFilter += ' AND p.owner_id = ?';
      params.push(query.ownerId);
    }
    if (query.propertyId) {
      propertyFilter += ' AND p.id = ?';
      params.push(query.propertyId);
    }

    const properties = db.prepare(`
      SELECT p.*, po.name as owner_name
      FROM properties p
      JOIN property_owners po ON p.owner_id = po.id
      ${propertyFilter}
      ORDER BY p.name
    `).all(...params) as Array<{
      id: string;
      organization_id: string;
      owner_id: string;
      name: string;
      property_type: string;
      address: string;
      status: string;
      created_at: string;
      updated_at: string;
      owner_name: string;
    }>;

    const report = [];

    for (const prop of properties) {
      const units = db.prepare(`
        SELECT ru.*, f.floor_label, b.name as building_name
        FROM rental_units ru
        JOIN floors f ON ru.floor_id = f.id
        JOIN buildings b ON f.building_id = b.id
        WHERE b.property_id = ?
      `).all(prop.id) as Array<{
        id: string;
        unit_number: string;
        monthly_rent_paisa: number;
        occupancy_status: string;
        floor_label: string;
        building_name: string;
      }>;

      const unitIds = units.map(u => u.id);
      if (unitIds.length === 0) continue;

      const placeholders = unitIds.map(() => '?').join(',');

      const agreements = db.prepare(`
        SELECT ra.*, ru.unit_number, t.name as tenant_name
        FROM rental_agreements ra
        JOIN rental_units ru ON ra.unit_id = ru.id
        JOIN tenants t ON ra.tenant_id = t.id
        WHERE ra.unit_id IN (${placeholders}) AND ra.organization_id = ? AND ra.status = 'active'
      `).all(...unitIds, user.organization_id) as Array<{ unit_id: string; tenant_name: string }>;

      const invoices = db.prepare(`
        SELECT ri.*, ra.monthly_rent_paisa, t.name as tenant_name, ru.unit_number
        FROM rent_invoices ri
        JOIN rental_agreements ra ON ri.agreement_id = ra.id
        JOIN tenants t ON ra.tenant_id = t.id
        JOIN rental_units ru ON ra.unit_id = ru.id
        WHERE ra.unit_id IN (${placeholders}) AND ri.organization_id = ?
          AND ri.status NOT IN ('draft', 'void')
          AND ri.billing_period_start <= ? AND ri.billing_period_end >= ?
      `).all(...unitIds, user.organization_id, query.endDate, query.startDate) as Array<{
        id: string;
        total_paisa: number;
      }>;

      const invoiceIds = invoices.map(i => i.id);
      let payments: Array<{ invoice_id: string | null; amount_paisa: number }> = [];
      if (invoiceIds.length > 0) {
        const invPlaceholders = invoiceIds.map(() => '?').join(',');
        payments = db.prepare(`
          SELECT p.*, ri.billing_period_start, ri.billing_period_end, t.name as tenant_name, ru.unit_number
          FROM payments p
          JOIN rent_invoices ri ON p.invoice_id = ri.id
          JOIN rental_agreements ra ON ri.agreement_id = ra.id
          JOIN tenants t ON ra.tenant_id = t.id
          JOIN rental_units ru ON ra.unit_id = ru.id
          WHERE p.invoice_id IN (${invPlaceholders}) AND p.organization_id = ? AND p.status = 'posted'
        `).all(...invoiceIds, user.organization_id) as Array<{ invoice_id: string | null; amount_paisa: number }>;
      }

      const propExpenses = db.prepare(`
        SELECT e.*, ec.name as category_name
        FROM expenses e
        JOIN expense_categories ec ON e.category_id = ec.id
        WHERE e.property_id = ? AND e.organization_id = ? AND e.status = 'recorded'
          AND e.expense_date >= ? AND e.expense_date <= ?
      `).all(prop.id, user.organization_id, query.startDate, query.endDate) as Array<{ amount_paisa: number }>;

      const rentBilled = invoices.reduce((sum, i) => sum + i.total_paisa, 0);
      const paymentsCollected = payments.reduce((sum, p) => sum + p.amount_paisa, 0);
      const expensesTotal = propExpenses.reduce((sum, e) => sum + e.amount_paisa, 0);

      const outstanding = invoices.reduce((sum, i) => {
        const paid = payments.filter(p => p.invoice_id === i.id).reduce((s, p) => s + p.amount_paisa, 0);
        return sum + Math.max(0, i.total_paisa - paid);
      }, 0);

      report.push({
        property: { ...prop, unitCount: units.length },
        units: units.map(u => ({ ...u, agreement: agreements.find(a => a.unit_id === u.id) })),
        agreements,
        invoices,
        payments,
        expenses: propExpenses,
        summary: {
          rentBilled,
          paymentsCollected,
          expenses: expensesTotal,
          outstanding,
          netIncome: paymentsCollected - expensesTotal,
        },
      });
    }

    const totals = {
      rentBilled: report.reduce((sum, r) => sum + r.summary.rentBilled, 0),
      paymentsCollected: report.reduce((sum, r) => sum + r.summary.paymentsCollected, 0),
      expenses: report.reduce((sum, r) => sum + r.summary.expenses, 0),
      outstanding: report.reduce((sum, r) => sum + r.summary.outstanding, 0),
      netIncome: report.reduce((sum, r) => sum + r.summary.netIncome, 0),
    };

    return { success: true, data: { report, totals, period: { startDate: query.startDate, endDate: query.endDate } } };
  });

  // ========== Tenant Reports ==========
  app.get('/api/reports/tenant', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const db = getDatabase();

    const query = z.object({
      propertyId: z.string().uuid().optional(),
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }).parse(request.query);

    let unitFilter = '';
    const params: unknown[] = [user.organization_id];

    if (query.propertyId) {
      unitFilter = 'AND b.property_id = ?';
      params.push(query.propertyId);
    }

    const tenants = db.prepare(`
      SELECT t.*, ra.id as agreement_id, ra.monthly_rent_paisa, ra.rent_due_day, ru.unit_number,
        f.floor_label, b.name as building_name, p.name as property_name
      FROM tenants t
      JOIN rental_agreements ra ON t.id = ra.tenant_id
      JOIN rental_units ru ON ra.unit_id = ru.id
      JOIN floors f ON ru.floor_id = f.id
      JOIN buildings b ON f.building_id = b.id
      JOIN properties p ON b.property_id = p.id
      WHERE t.organization_id = ? AND ra.status = 'active' ${unitFilter}
      ORDER BY t.name
    `).all(...params) as Array<{
      id: string;
      name: string;
      phone: string;
      agreement_id: string;
      monthly_rent_paisa: number;
      unit_number: string;
    }>;

    const report = [];

    for (const tenant of tenants) {
      const invoices = db.prepare(`
        SELECT ri.*
        FROM rent_invoices ri
        WHERE ri.agreement_id = ? AND ri.organization_id = ?
          AND ri.status NOT IN ('draft', 'void')
          AND ri.billing_period_start <= ? AND ri.billing_period_end >= ?
        ORDER BY ri.billing_period_start
      `).all(tenant.agreement_id, user.organization_id, query.endDate, query.startDate) as Array<{
        id: string;
        total_paisa: number;
      }>;

      const invoiceIds = invoices.map(i => i.id);
      let payments: Array<{ invoice_id: string | null; amount_paisa: number }> = [];
      if (invoiceIds.length > 0) {
        const invPlaceholders = invoiceIds.map(() => '?').join(',');
        payments = db.prepare(`
          SELECT * FROM payments WHERE invoice_id IN (${invPlaceholders}) AND organization_id = ? AND status = 'posted'
        `).all(...invoiceIds, user.organization_id) as Array<{ invoice_id: string | null; amount_paisa: number }>;
      }

      const rentBilled = invoices.reduce((sum, i) => sum + i.total_paisa, 0);
      const paymentsCollected = payments.reduce((sum, p) => sum + p.amount_paisa, 0);
      const outstanding = invoices.reduce((sum, i) => {
        const paid = payments.filter(p => p.invoice_id === i.id).reduce((s, p) => s + p.amount_paisa, 0);
        return sum + Math.max(0, i.total_paisa - paid);
      }, 0);

      report.push({
        tenant: { ...tenant, monthly_rent_paisa: tenant.monthly_rent_paisa },
        invoices,
        payments,
        summary: {
          rentBilled,
          paymentsCollected,
          outstanding,
          invoiceCount: invoices.length,
          paidInvoiceCount: invoices.filter(i => {
            const paid = payments.filter(p => p.invoice_id === i.id).reduce((s, p) => s + p.amount_paisa, 0);
            return paid >= i.total_paisa;
          }).length,
        },
      });
    }

    const totals = {
      rentBilled: report.reduce((sum, r) => sum + r.summary.rentBilled, 0),
      paymentsCollected: report.reduce((sum, r) => sum + r.summary.paymentsCollected, 0),
      outstanding: report.reduce((sum, r) => sum + r.summary.outstanding, 0),
      totalTenants: report.length,
    };

    return { success: true, data: { report, totals, period: { startDate: query.startDate, endDate: query.endDate } } };
  });

  // ========== Monthly Summary ==========
  app.get('/api/reports/monthly', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const db = getDatabase();

    const currentYear = Number(getCurrentDateInDhaka().slice(0, 4));
    const query = z.object({
      year: z.coerce.number().int().min(2020).max(2030).default(currentYear),
      propertyId: z.string().uuid().optional(),
    }).parse(request.query);

    const months: Array<{
      month: number;
      monthName: string;
      rentBilled: number;
      paymentsCollected: number;
      expenses: number;
      netIncome: number;
    }> = [];

    for (let month = 1; month <= 12; month++) {
      const { start: startDate, end: endDate } = getDhakaMonthRange(query.year, month);

      const billedParams: unknown[] = [user.organization_id, startDate];
      let billedFilter = '';
      if (query.propertyId) {
        billedFilter = 'AND b.property_id = ?';
        billedParams.push(query.propertyId);
      }

      const rentBilled = db.prepare(`
        SELECT COALESCE(SUM(ri.total_paisa), 0) as total
        FROM rent_invoices ri
        JOIN rental_agreements ra ON ri.agreement_id = ra.id
        JOIN rental_units ru ON ra.unit_id = ru.id
        JOIN floors f ON ru.floor_id = f.id
        JOIN buildings b ON f.building_id = b.id
        WHERE ri.organization_id = ? AND ri.status NOT IN ('draft', 'void')
          AND ri.billing_period_start = ? ${billedFilter}
      `).get(...billedParams) as { total: number };

      const paymentParams: unknown[] = [
        user.organization_id,
        startDate + ' 00:00:00',
        endDate + ' 23:59:59',
      ];
      let paymentFilter = '';
      if (query.propertyId) {
        paymentFilter = 'AND b.property_id = ?';
        paymentParams.push(query.propertyId);
      }

      const paymentsCollected = db.prepare(`
        SELECT COALESCE(SUM(p.amount_paisa), 0) as total
        FROM payments p
        JOIN rent_invoices ri ON p.invoice_id = ri.id
        JOIN rental_agreements ra ON ri.agreement_id = ra.id
        JOIN rental_units ru ON ra.unit_id = ru.id
        JOIN floors f ON ru.floor_id = f.id
        JOIN buildings b ON f.building_id = b.id
        WHERE p.organization_id = ? AND p.status = 'posted'
          AND p.paid_at >= ? AND p.paid_at <= ? ${paymentFilter}
      `).get(...paymentParams) as { total: number };

      const expenseParams: unknown[] = [user.organization_id, startDate, endDate];
      let expenseFilter = '';
      if (query.propertyId) {
        expenseFilter = 'AND e.property_id = ?';
        expenseParams.push(query.propertyId);
      }

      const expenses = db.prepare(`
        SELECT COALESCE(SUM(e.amount_paisa), 0) as total
        FROM expenses e
        WHERE e.organization_id = ? AND e.status = 'recorded'
          AND e.expense_date >= ? AND e.expense_date <= ? ${expenseFilter}
      `).get(...expenseParams) as { total: number };

      months.push({
        month,
        monthName: MONTH_NAMES[month - 1],
        rentBilled: rentBilled.total,
        paymentsCollected: paymentsCollected.total,
        expenses: expenses.total,
        netIncome: paymentsCollected.total - expenses.total,
      });
    }

    const totals = {
      rentBilled: months.reduce((sum, m) => sum + m.rentBilled, 0),
      paymentsCollected: months.reduce((sum, m) => sum + m.paymentsCollected, 0),
      expenses: months.reduce((sum, m) => sum + m.expenses, 0),
      netIncome: months.reduce((sum, m) => sum + m.netIncome, 0),
    };

    return { success: true, data: { months, totals, year: query.year } };
  });

  // ========== Owner Statement ==========
  app.get('/api/reports/owner-statement', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'accountant']);
    const db = getDatabase();

    const query = z.object({
      ownerId: z.string().uuid(),
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }).parse(request.query);

    const owner = db.prepare('SELECT * FROM property_owners WHERE id = ? AND organization_id = ?')
      .get(query.ownerId, user.organization_id);

    if (!owner) {
      return reply.code(404).send({ success: false, error: 'Owner not found' });
    }

    const properties = db.prepare('SELECT * FROM properties WHERE owner_id = ? AND organization_id = ?')
      .all(query.ownerId, user.organization_id) as Array<{
      id: string;
      name: string;
      property_type: string;
      address: string;
      status: string;
    }>;

    if (properties.length === 0) {
      return {
        success: true,
        data: {
          owner,
          properties: [],
          summary: { rentBilled: 0, paymentsCollected: 0, expenses: 0, netIncome: 0 },
          period: { startDate: query.startDate, endDate: query.endDate },
        },
      };
    }

    const propertyReports = [];

    for (const prop of properties) {
      const invoices = db.prepare(`
        SELECT ri.*
        FROM rent_invoices ri
        JOIN rental_agreements ra ON ri.agreement_id = ra.id
        JOIN rental_units ru ON ra.unit_id = ru.id
        JOIN floors f ON ru.floor_id = f.id
        JOIN buildings b ON f.building_id = b.id
        WHERE b.property_id = ? AND ri.organization_id = ?
          AND ri.status NOT IN ('draft', 'void')
          AND ri.billing_period_start <= ? AND ri.billing_period_end >= ?
      `).all(prop.id, user.organization_id, query.endDate, query.startDate) as Array<{
        id: string;
        total_paisa: number;
      }>;

      const invoiceIds = invoices.map(i => i.id);
      let payments: Array<{ id: string; amount_paisa: number }> = [];
      if (invoiceIds.length > 0) {
        const invPlaceholders = invoiceIds.map(() => '?').join(',');
        payments = db.prepare(`
          SELECT p.* FROM payments p WHERE p.invoice_id IN (${invPlaceholders}) AND p.organization_id = ? AND p.status = 'posted'
        `).all(...invoiceIds, user.organization_id) as Array<{ id: string; amount_paisa: number }>;
      }

      const expenses = db.prepare(`
        SELECT e.*, ec.name as category_name
        FROM expenses e
        JOIN expense_categories ec ON e.category_id = ec.id
        WHERE e.property_id = ? AND e.organization_id = ? AND e.status = 'recorded'
          AND e.expense_date >= ? AND e.expense_date <= ?
      `).all(prop.id, user.organization_id, query.startDate, query.endDate) as Array<{
        id: string;
        amount_paisa: number;
      }>;

      const rentBilled = invoices.reduce((sum, i) => sum + i.total_paisa, 0);
      const paymentsCollected = payments.reduce((sum, p) => sum + p.amount_paisa, 0);
      const expensesTotal = expenses.reduce((sum, e) => sum + e.amount_paisa, 0);

      propertyReports.push({
        property: prop,
        rentBilled,
        paymentsCollected,
        expenses: expensesTotal,
        netIncome: paymentsCollected - expensesTotal,
        invoices,
        payments,
        expenseItems: expenses,
      });
    }

    const summary = {
      rentBilled: propertyReports.reduce((sum, r) => sum + r.rentBilled, 0),
      paymentsCollected: propertyReports.reduce((sum, r) => sum + r.paymentsCollected, 0),
      expenses: propertyReports.reduce((sum, r) => sum + r.expenses, 0),
      netIncome: propertyReports.reduce((sum, r) => sum + r.netIncome, 0),
    };

    return {
      success: true,
      data: { owner, properties: propertyReports, summary, period: { startDate: query.startDate, endDate: query.endDate } },
    };
  });

  // ========== Audit Logs (for Settings -> Audit Trail) ==========
  app.get('/api/audit-logs', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'accountant']);
    const db = getDatabase();

    const query = z.object({
      limit: z.coerce.number().int().min(1).max(100).default(50),
    }).parse(request.query);

    const logs = db.prepare(`
      SELECT al.*, u.name as actor_name, u.email as actor_email
      FROM audit_logs al
      JOIN users u ON al.actor_user_id = u.id
      WHERE al.organization_id = ?
      ORDER BY al.created_at DESC
      LIMIT ?
    `).all(user.organization_id, query.limit);

    return { success: true, data: { logs } };
  });

  // ========== Occupancy Dashboard ==========
  app.get('/api/dashboard/occupancy', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const db = getDatabase();

    const query = z.object({
      propertyId: z.string().uuid().optional(),
      buildingId: z.string().uuid().optional(),
      floorId: z.string().uuid().optional(),
      status: z.enum(['vacant', 'occupied', 'maintenance']).optional(),
    }).parse(request.query);

    // Build WHERE clause for units
    let unitWhere = 'WHERE ru.organization_id = ?';
    const unitParams: unknown[] = [user.organization_id];

    if (query.floorId) {
      unitWhere += ' AND ru.floor_id = ?';
      unitParams.push(query.floorId);
    } else if (query.buildingId) {
      unitWhere += ' AND f.building_id = ?';
      unitParams.push(query.buildingId);
    } else if (query.propertyId) {
      unitWhere += ' AND p.id = ?';
      unitParams.push(query.propertyId);
    }
    if (query.status) {
      unitWhere += ' AND ru.occupancy_status = ?';
      unitParams.push(query.status);
    }

    // Get units with tenant and agreement info
    const units = db.prepare(`
      SELECT
        ru.id, ru.unit_number, ru.unit_type, ru.monthly_rent_paisa, ru.security_deposit_paisa, ru.occupancy_status,
        f.id as floor_id, f.floor_label, f.sort_order as floor_order,
        b.id as building_id, b.name as building_name,
        p.id as property_id, p.name as property_name,
        t.id as tenant_id, t.name as tenant_name, t.phone as tenant_phone,
        ra.id as agreement_id, ra.start_date, ra.end_date
      FROM rental_units ru
      JOIN floors f ON ru.floor_id = f.id
      JOIN buildings b ON f.building_id = b.id
      JOIN properties p ON b.property_id = p.id
      LEFT JOIN rental_agreements ra ON ru.id = ra.unit_id AND ra.status = 'active'
      LEFT JOIN tenants t ON ra.tenant_id = t.id
      ${unitWhere}
      ORDER BY p.name, b.name, f.sort_order, ru.unit_number
    `).all(...unitParams) as Array<{
      id: string;
      unit_number: string;
      unit_type: string;
      monthly_rent_paisa: number;
      security_deposit_paisa: number;
      occupancy_status: string;
      floor_id: string;
      floor_label: string;
      floor_order: number;
      building_id: string;
      building_name: string;
      property_id: string;
      property_name: string;
      tenant_id: string | null;
      tenant_name: string | null;
      tenant_phone: string | null;
      agreement_id: string | null;
      start_date: string | null;
      end_date: string | null;
    }>;

    // Summary counts
    const totalUnits = units.length;
    const occupiedUnits = units.filter(u => u.occupancy_status === 'occupied').length;
    const vacantUnits = units.filter(u => u.occupancy_status === 'vacant').length;
    const maintenanceUnits = units.filter(u => u.occupancy_status === 'maintenance').length;
    const occupancyRate = totalUnits > 0 ? Math.round((occupiedUnits / totalUnits) * 1000) / 10 : 0;

    // Filter options - properties, buildings, floors for dropdowns
    const properties = db.prepare(`
      SELECT id, name FROM properties
      WHERE organization_id = ? AND status = 'active'
      ORDER BY name
    `).all(user.organization_id) as Array<{ id: string; name: string }>;

    let buildingWhere = 'WHERE b.organization_id = ?';
    const buildingParams: unknown[] = [user.organization_id];
    if (query.propertyId) {
      buildingWhere += ' AND b.property_id = ?';
      buildingParams.push(query.propertyId);
    }
    const buildings = db.prepare(`
      SELECT b.id, b.name, b.property_id FROM buildings b
      ${buildingWhere}
      ORDER BY b.name
    `).all(...buildingParams) as Array<{ id: string; name: string; property_id: string }>;

    let floorWhere = 'WHERE f.organization_id = ?';
    const floorParams: unknown[] = [user.organization_id];
    if (query.buildingId) {
      floorWhere += ' AND f.building_id = ?';
      floorParams.push(query.buildingId);
    } else if (query.propertyId) {
      floorWhere += ' AND b.property_id = ?';
      floorParams.push(query.propertyId);
    }
    const floors = db.prepare(`
      SELECT f.id, f.floor_label, f.building_id, b.name as building_name
      FROM floors f
      JOIN buildings b ON f.building_id = b.id
      ${floorWhere}
      ORDER BY b.name, f.sort_order
    `).all(...floorParams) as Array<{ id: string; floor_label: string; building_id: string; building_name: string }>;

    return {
      success: true,
      data: {
        units,
        summary: {
          totalUnits,
          occupiedUnits,
          vacantUnits,
          maintenanceUnits,
          occupancyRate,
        },
        filters: {
          properties,
          buildings,
          floors,
          applied: query,
        },
      },
    };
  });
}
