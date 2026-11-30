import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { getDatabase, withTransaction, auditLog } from '../db/database.js';
import { generateId, getCurrentDateTimeInDhaka, getBillingPeriod, formatDate } from '../../shared/utils.js';
import { requireOrgAccess, requireRole } from '../utils/auth.js';
import { rentInvoiceGenerationSchema, paymentSchema, paymentReverseSchema } from '../utils/validation.js';
import type { InvoiceStatus } from '../../shared/types.js';

const ALLOWED_INVOICE_STATUSES = ['draft', 'issued', 'paid', 'partial', 'overdue', 'void'] as const;

export async function rentalRoutes(app: FastifyInstance) {
  // ========== Rent Invoices ==========
  app.get('/api/invoices', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const db = getDatabase();

    const query = z.object({
      status: z.string().optional(),
      agreementId: z.string().uuid().optional(),
      tenantId: z.string().uuid().optional(),
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(20),
    }).parse(request.query);

    let sql = `
      SELECT ri.*, ra.monthly_rent_paisa as agreement_rent, ra.tenant_id, t.name as tenant_name, t.phone as tenant_phone,
        ru.unit_number, b.name as building_name, p.name as property_name
      FROM rent_invoices ri
      JOIN rental_agreements ra ON ri.agreement_id = ra.id
      JOIN tenants t ON ra.tenant_id = t.id
      JOIN rental_units ru ON ra.unit_id = ru.id
      JOIN floors f ON ru.floor_id = f.id
      JOIN buildings b ON f.building_id = b.id
      JOIN properties p ON b.property_id = p.id
      WHERE ri.organization_id = ?
    `;
    const params: unknown[] = [user.organization_id];

    if (query.status) {
      const statuses = query.status.split(',').map(s => s.trim()).filter(Boolean);
      const invalid = statuses.filter(s => !(ALLOWED_INVOICE_STATUSES as readonly string[]).includes(s));
      if (invalid.length > 0) {
        return reply.code(400).send({ success: false, error: `Invalid invoice status: ${invalid.join(', ')}` });
      }
      if (statuses.length > 0) {
        sql += ` AND ri.status IN (${statuses.map(() => '?').join(',')})`;
        params.push(...statuses);
      }
    }
    if (query.agreementId) {
      sql += ' AND ri.agreement_id = ?';
      params.push(query.agreementId);
    }
    if (query.tenantId) {
      sql += ' AND ra.tenant_id = ?';
      params.push(query.tenantId);
    }
    if (query.startDate) {
      sql += ' AND ri.billing_period_start >= ?';
      params.push(query.startDate);
    }
    if (query.endDate) {
      sql += ' AND ri.billing_period_end <= ?';
      params.push(query.endDate);
    }

    // Count total
    const countSql = sql.replace(
      'SELECT ri.*, ra.monthly_rent_paisa as agreement_rent, ra.tenant_id, t.name as tenant_name, t.phone as tenant_phone,\n        ru.unit_number, b.name as building_name, p.name as property_name',
      'SELECT COUNT(*) as count'
    );
    const total = db.prepare(countSql).get(...params) as { count: number };

    sql += ' ORDER BY ri.billing_period_start DESC, ri.created_at DESC';
    sql += ' LIMIT ? OFFSET ?';
    params.push(query.pageSize, (query.page - 1) * query.pageSize);

    const invoices = db.prepare(sql).all(...params) as Array<{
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
      status: string;
      created_at: string;
      updated_at: string;
      paid_paisa?: number;
      outstanding_paisa?: number;
    }>;

    // Calculate paid amounts for each invoice
    for (const invoice of invoices) {
      const paid = db.prepare(`
        SELECT COALESCE(SUM(amount_paisa), 0) as paid FROM payments WHERE invoice_id = ? AND status = 'posted'
      `).get(invoice.id) as { paid: number };
      invoice.paid_paisa = paid.paid;
      invoice.outstanding_paisa = Math.max(0, invoice.total_paisa - paid.paid);
    }

    return {
      success: true,
      data: {
        invoices,
        pagination: {
          page: query.page,
          pageSize: query.pageSize,
          total: total.count,
          totalPages: Math.ceil(total.count / query.pageSize),
        },
      },
    };
  });

  app.get('/api/invoices/:invoiceId', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const params = z.object({ invoiceId: z.string().uuid() }).parse(request.params);
    const db = getDatabase();

    const invoice = db.prepare(`
      SELECT ri.*, ra.monthly_rent_paisa as agreement_rent, ra.rent_due_day, ra.tenant_id,
        t.name as tenant_name, t.phone as tenant_phone,
        ru.unit_number, b.name as building_name, p.name as property_name
      FROM rent_invoices ri
      JOIN rental_agreements ra ON ri.agreement_id = ra.id
      JOIN tenants t ON ra.tenant_id = t.id
      JOIN rental_units ru ON ra.unit_id = ru.id
      JOIN floors f ON ru.floor_id = f.id
      JOIN buildings b ON f.building_id = b.id
      JOIN properties p ON b.property_id = p.id
      WHERE ri.id = ? AND ri.organization_id = ?
    `).get(params.invoiceId, user.organization_id) as {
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
      status: string;
      created_at: string;
      updated_at: string;
      agreement_rent: number;
      rent_due_day: number;
      tenant_name: string;
      tenant_phone: string;
      unit_number: string;
      building_name: string;
      property_name: string;
    } | null;

    if (!invoice) {
      return reply.code(404).send({ success: false, error: 'Invoice not found' });
    }

    const payments = db.prepare(`
      SELECT * FROM payments WHERE invoice_id = ? ORDER BY paid_at
    `).all(params.invoiceId) as Array<{
      id: string;
      organization_id: string;
      tenant_id: string;
      invoice_id: string | null;
      amount_paisa: number;
      payment_method: string;
      transaction_reference: string | null;
      paid_at: string;
      status: string;
      recorded_by: string;
      created_at: string;
    }>;

    const paid = payments
      .filter((p: any) => p.status === 'posted')
      .reduce((sum: number, p: any) => sum + p.amount_paisa, 0);

    return {
      success: true,
      data: {
        invoice: {
          ...invoice,
          paid_paisa: paid,
          outstanding_paisa: Math.max(0, invoice.total_paisa - paid),
        },
        payments,
      },
    };
  });

  // Void an invoice (only if no posted payments exist)
  app.post('/api/invoices/:invoiceId/void', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'accountant']);
    const params = z.object({ invoiceId: z.string().uuid() }).parse(request.params);
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    const invoice = db.prepare('SELECT id, status, total_paisa FROM rent_invoices WHERE id = ? AND organization_id = ?')
      .get(params.invoiceId, user.organization_id) as { id: string; status: string; total_paisa: number } | undefined;

    if (!invoice) {
      return reply.code(404).send({ success: false, error: 'Invoice not found' });
    }
    if (invoice.status === 'void') {
      return reply.code(400).send({ success: false, error: 'Invoice is already void' });
    }

    const postedPaid = db.prepare(`
      SELECT COALESCE(SUM(amount_paisa), 0) as paid FROM payments WHERE invoice_id = ? AND status = 'posted'
    `).get(params.invoiceId) as { paid: number };

    if (postedPaid.paid > 0) {
      return reply.code(400).send({
        success: false,
        error: 'Cannot void an invoice with active posted payments. Reverse payments first.',
      });
    }

    db.prepare(`UPDATE rent_invoices SET status = 'void', updated_at = ? WHERE id = ?`).run(now, params.invoiceId);
    auditLog(user.organization_id, user.id, 'rent_invoice', params.invoiceId, 'void', { status: invoice.status }, { status: 'void' });

    return { success: true, message: 'Invoice voided' };
  });

  // Generate monthly invoices
  app.post('/api/invoices/generate', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'property_manager', 'accountant']);
    const input = rentInvoiceGenerationSchema.parse(request.body);
    if (input.billingPeriodEnd < input.billingPeriodStart) {
      return reply.code(400).send({ success: false, error: 'Billing period end must be on or after start date' });
    }
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();
    const billingMonthPrefix = input.billingPeriodStart.slice(0, 7);

    // Verify all agreements belong to organization and are active
    const placeholders = input.agreementIds.map(() => '?').join(',');
    const agreements = db.prepare(`
      SELECT ra.*, ru.monthly_rent_paisa as unit_rent
      FROM rental_agreements ra
      JOIN rental_units ru ON ra.unit_id = ru.id
      WHERE ra.id IN (${placeholders}) AND ra.organization_id = ? AND ra.status = 'active'
    `).all(...input.agreementIds, user.organization_id) as Array<{
      id: string;
      monthly_rent_paisa: number;
      rent_due_day: number;
      billing_day: number;
      unit_rent: number;
    }>;

    if (agreements.length !== input.agreementIds.length) {
      return reply.code(400).send({ success: false, error: 'One or more agreements not found or not active' });
    }

    const results = withTransaction((database) => {
      const created: string[] = [];
      const skipped: string[] = [];

      for (const agreement of agreements) {
        // Prevent duplicate monthly invoice for the same agreement & billing month (ignoring voided)
        const existing = database.prepare(`
          SELECT id FROM rent_invoices
          WHERE agreement_id = ? AND status != 'void' AND (
            (billing_period_start = ? AND billing_period_end = ?)
            OR substr(billing_period_start, 1, 7) = ?
          )
        `).get(agreement.id, input.billingPeriodStart, input.billingPeriodEnd, billingMonthPrefix);

        if (existing) {
          skipped.push(agreement.id);
          continue;
        }

        const period = getBillingPeriod(input.billingPeriodStart, agreement.rent_due_day);
        const totalPaisa = agreement.monthly_rent_paisa;

        const invoiceId = generateId();
        database.prepare(`
          INSERT INTO rent_invoices (id, organization_id, agreement_id, billing_period_start, billing_period_end, issue_date, due_date, rent_amount_paisa, additional_charges_paisa, discount_paisa, total_paisa, status, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          invoiceId,
          user.organization_id,
          agreement.id,
          period.start,
          period.end,
          period.start,
          period.due,
          agreement.monthly_rent_paisa,
          0,
          0,
          totalPaisa,
          'issued',
          now,
          now
        );

        created.push(invoiceId);
        auditLog(user.organization_id, user.id, 'rent_invoice', invoiceId, 'create', null, {
          agreement_id: agreement.id,
          billing_period_start: period.start,
          billing_period_end: period.end,
          total_paisa: totalPaisa,
        });
      }

      return { created, skipped };
    });

    return { success: true, data: results };
  });

  // Preview invoices before generation
  app.post('/api/invoices/preview', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const input = rentInvoiceGenerationSchema.parse(request.body);
    const db = getDatabase();
    const billingMonthPrefix = input.billingPeriodStart.slice(0, 7);

    const placeholders = input.agreementIds.map(() => '?').join(',');
    const agreements = db.prepare(`
      SELECT ra.id, ra.monthly_rent_paisa, ra.rent_due_day, ra.billing_day, t.name as tenant_name, ru.unit_number
      FROM rental_agreements ra
      JOIN tenants t ON ra.tenant_id = t.id
      JOIN rental_units ru ON ra.unit_id = ru.id
      WHERE ra.id IN (${placeholders}) AND ra.organization_id = ? AND ra.status = 'active'
    `).all(...input.agreementIds, user.organization_id) as Array<{
      id: string;
      monthly_rent_paisa: number;
      rent_due_day: number;
      billing_day: number;
      tenant_name: string;
      unit_number: string;
    }>;

    const preview = agreements.map(agreement => {
      const period = getBillingPeriod(input.billingPeriodStart, agreement.rent_due_day);
      const existing = db.prepare(`
        SELECT id FROM rent_invoices
        WHERE agreement_id = ? AND status != 'void' AND substr(billing_period_start, 1, 7) = ?
      `).get(agreement.id, billingMonthPrefix);

      return {
        agreementId: agreement.id,
        tenantName: agreement.tenant_name,
        unitNumber: agreement.unit_number,
        rentAmountPaisa: agreement.monthly_rent_paisa,
        totalPaisa: agreement.monthly_rent_paisa,
        billingPeriodStart: period.start,
        billingPeriodEnd: period.end,
        dueDate: period.due,
        wouldDuplicate: !!existing,
      };
    });

    return { success: true, data: { preview } };
  });

  // ========== Payments ==========
  app.get('/api/payments', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const db = getDatabase();

    const query = z.object({
      tenantId: z.string().uuid().optional(),
      invoiceId: z.string().uuid().optional(),
      status: z.enum(['posted', 'reversed']).optional(),
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(20),
    }).parse(request.query);

    let sql = `
      SELECT p.*, t.name as tenant_name, ri.billing_period_start, ri.billing_period_end, u.name as recorded_by_name
      FROM payments p
      JOIN tenants t ON p.tenant_id = t.id
      LEFT JOIN rent_invoices ri ON p.invoice_id = ri.id
      JOIN users u ON p.recorded_by = u.id
      WHERE p.organization_id = ?
    `;
    const params: unknown[] = [user.organization_id];

    if (query.tenantId) {
      sql += ' AND p.tenant_id = ?';
      params.push(query.tenantId);
    }
    if (query.invoiceId) {
      sql += ' AND p.invoice_id = ?';
      params.push(query.invoiceId);
    }
    if (query.status) {
      sql += ' AND p.status = ?';
      params.push(query.status);
    }
    if (query.startDate) {
      sql += ' AND p.paid_at >= ?';
      params.push(query.startDate);
    }
    if (query.endDate) {
      sql += ' AND p.paid_at <= ?';
      params.push(query.endDate);
    }

    const countSql = sql.replace('SELECT p.*, t.name as tenant_name, ri.billing_period_start, ri.billing_period_end, u.name as recorded_by_name', 'SELECT COUNT(*) as count');
    const total = db.prepare(countSql).get(...params) as { count: number };

    sql += ' ORDER BY p.paid_at DESC, p.created_at DESC';
    sql += ' LIMIT ? OFFSET ?';
    params.push(query.pageSize, (query.page - 1) * query.pageSize);

    const payments = db.prepare(sql).all(...params) as Array<{
      id: string;
      organization_id: string;
      tenant_id: string;
      invoice_id: string | null;
      amount_paisa: number;
      payment_method: string;
      transaction_reference: string | null;
      paid_at: string;
      status: string;
      recorded_by: string;
      created_at: string;
      tenant_name: string;
      billing_period_start: string | null;
      billing_period_end: string | null;
      recorded_by_name: string;
    }>;

    return {
      success: true,
      data: {
        payments,
        pagination: {
          page: query.page,
          pageSize: query.pageSize,
          total: total.count,
          totalPages: Math.ceil(total.count / query.pageSize),
        },
      },
    };
  });

  app.post('/api/payments', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'property_manager', 'accountant', 'staff']);
    const input = paymentSchema.parse(request.body);
    const headerKey = typeof request.headers['idempotency-key'] === 'string' ? request.headers['idempotency-key'].trim() : undefined;
    const idempotencyKey = input.idempotencyKey || headerKey || null;
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    // Idempotency retry check
    if (idempotencyKey) {
      const existingPayment = db.prepare(`
        SELECT id FROM payments WHERE organization_id = ? AND idempotency_key = ?
      `).get(user.organization_id, idempotencyKey) as { id: string } | undefined;
      if (existingPayment) {
        return { success: true, data: { paymentId: existingPayment.id, deduplicated: true } };
      }
    }

    // Verify tenant belongs to organization
    const tenant = db.prepare('SELECT id FROM tenants WHERE id = ? AND organization_id = ?')
      .get(input.tenantId, user.organization_id);

    if (!tenant) {
      return reply.code(400).send({ success: false, error: 'Invalid tenant' });
    }

    const result = withTransaction((database) => {
      // Verify invoice belongs to org, matches tenant, and is payable
      const invoice = database.prepare(`
        SELECT ri.id, ri.total_paisa, ri.status, ra.tenant_id as agreement_tenant_id
        FROM rent_invoices ri
        JOIN rental_agreements ra ON ri.agreement_id = ra.id
        WHERE ri.id = ? AND ri.organization_id = ?
      `).get(input.invoiceId, user.organization_id) as {
        id: string;
        total_paisa: number;
        status: string;
        agreement_tenant_id: string;
      } | undefined;

      if (!invoice) {
        return { errorStatus: 400, error: 'Invalid invoice' };
      }

      if (invoice.agreement_tenant_id !== input.tenantId) {
        return { errorStatus: 400, error: 'Invoice does not belong to the selected tenant' };
      }

      if (invoice.status === 'void' || invoice.status === 'draft') {
        return { errorStatus: 400, error: `Cannot record payment against a ${invoice.status} invoice` };
      }

      const existingPaid = database.prepare(`
        SELECT COALESCE(SUM(amount_paisa), 0) as paid FROM payments WHERE invoice_id = ? AND status = 'posted'
      `).get(input.invoiceId) as { paid: number };

      if (existingPaid.paid >= invoice.total_paisa || invoice.status === 'paid') {
        return { errorStatus: 400, error: 'Invoice is already fully paid' };
      }

      if (existingPaid.paid + input.amountPaisa > invoice.total_paisa) {
        return { errorStatus: 400, error: 'Payment amount exceeds invoice outstanding balance' };
      }

      const paymentId = generateId();
      const paidAt = `${input.paidAt} 00:00:00`;

      database.prepare(`
        INSERT INTO payments (id, organization_id, tenant_id, invoice_id, amount_paisa, payment_method, transaction_reference, idempotency_key, paid_at, status, recorded_by, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        paymentId,
        user.organization_id,
        input.tenantId,
        input.invoiceId,
        input.amountPaisa,
        input.paymentMethod,
        input.transactionReference || null,
        idempotencyKey,
        paidAt,
        'posted',
        user.id,
        now,
        now
      );

      const paid = database.prepare(`
        SELECT COALESCE(SUM(amount_paisa), 0) as paid FROM payments WHERE invoice_id = ? AND status = 'posted'
      `).get(input.invoiceId) as { paid: number };

      const newStatus: InvoiceStatus = paid.paid >= invoice.total_paisa ? 'paid' : 'partial';

      database.prepare(`
        UPDATE rent_invoices SET status = ?, updated_at = ? WHERE id = ?
      `).run(newStatus, now, input.invoiceId);

      auditLog(user.organization_id, user.id, 'payment', paymentId, 'create', null, input);

      return { paymentId, status: newStatus };
    });

    if ('errorStatus' in result && result.errorStatus) {
      return reply.code(result.errorStatus).send({ success: false, error: result.error });
    }

    return { success: true, data: { paymentId: result.paymentId, invoiceStatus: result.status } };
  });

  // Reverse payment
  app.post('/api/payments/reverse', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'accountant']);
    const input = paymentReverseSchema.parse(request.body);
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    const payment = db.prepare('SELECT * FROM payments WHERE id = ? AND organization_id = ? AND status = ?')
      .get(input.paymentId, user.organization_id, 'posted') as { id: string; invoice_id: string | null; amount_paisa: number } | undefined;

    if (!payment) {
      return reply.code(404).send({ success: false, error: 'Payment not found or already reversed' });
    }

    return withTransaction((database) => {
      database.prepare(`
        UPDATE payments SET status = ?, updated_at = ? WHERE id = ?
      `).run('reversed', now, input.paymentId);

      // Update invoice status if applicable (never resurrect void/draft invoices)
      if (payment.invoice_id) {
        const invoice = database.prepare('SELECT total_paisa, status FROM rent_invoices WHERE id = ?')
          .get(payment.invoice_id) as { total_paisa: number; status: string } | undefined;

        if (invoice && invoice.status !== 'void' && invoice.status !== 'draft') {
          const paid = database.prepare(`
            SELECT COALESCE(SUM(amount_paisa), 0) as paid FROM payments WHERE invoice_id = ? AND status = 'posted'
          `).get(payment.invoice_id) as { paid: number };

          let newStatus: InvoiceStatus = 'issued';
          if (paid.paid >= invoice.total_paisa) {
            newStatus = 'paid';
          } else if (paid.paid > 0) {
            newStatus = 'partial';
          }

          database.prepare(`
            UPDATE rent_invoices SET status = ?, updated_at = ? WHERE id = ?
          `).run(newStatus, now, payment.invoice_id);
        }
      }

      auditLog(user.organization_id, user.id, 'payment', input.paymentId, 'reverse', { status: 'posted' }, { status: 'reversed' });

      return { success: true, message: 'Payment reversed' };
    });
  });

  // ========== Expenses ==========
  app.get('/api/expense-categories', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const db = getDatabase();

    const categories = db.prepare(`
      SELECT * FROM expense_categories WHERE organization_id = ? ORDER BY name
    `).all(user.organization_id) as Array<{
      id: string;
      organization_id: string;
      name: string;
      created_at: string;
      updated_at: string;
    }>;

    return { success: true, data: { categories } };
  });

  app.post('/api/expense-categories', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'accountant']);
    const input = z.object({ name: z.string().min(2).max(50) }).parse(request.body);
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    const categoryId = generateId();
    try {
      db.prepare(`
        INSERT INTO expense_categories (id, organization_id, name, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?)
      `).run(categoryId, user.organization_id, input.name, now, now);
    } catch {
      return reply.code(400).send({ success: false, error: 'Category already exists' });
    }

    return { success: true, data: { categoryId } };
  });

  app.get('/api/expenses', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const db = getDatabase();

    const query = z.object({
      propertyId: z.string().uuid().optional(),
      unitId: z.string().uuid().optional(),
      categoryId: z.string().uuid().optional(),
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(20),
    }).parse(request.query);

    let sql = `
      SELECT e.*, ec.name as category_name, p.name as property_name, ru.unit_number
      FROM expenses e
      JOIN expense_categories ec ON e.category_id = ec.id
      JOIN properties p ON e.property_id = p.id
      LEFT JOIN rental_units ru ON e.unit_id = ru.id
      WHERE e.organization_id = ?
    `;
    const params: unknown[] = [user.organization_id];

    if (query.propertyId) {
      sql += ' AND e.property_id = ?';
      params.push(query.propertyId);
    }
    if (query.unitId) {
      sql += ' AND e.unit_id = ?';
      params.push(query.unitId);
    }
    if (query.categoryId) {
      sql += ' AND e.category_id = ?';
      params.push(query.categoryId);
    }
    if (query.startDate) {
      sql += ' AND e.expense_date >= ?';
      params.push(query.startDate);
    }
    if (query.endDate) {
      sql += ' AND e.expense_date <= ?';
      params.push(query.endDate);
    }

    const countSql = sql.replace('SELECT e.*, ec.name as category_name, p.name as property_name, ru.unit_number', 'SELECT COUNT(*) as count');
    const total = db.prepare(countSql).get(...params) as { count: number };

    sql += ' ORDER BY e.expense_date DESC, e.created_at DESC';
    sql += ' LIMIT ? OFFSET ?';
    params.push(query.pageSize, (query.page - 1) * query.pageSize);

    const expenses = db.prepare(sql).all(...params) as Array<{
      id: string;
      organization_id: string;
      property_id: string;
      unit_id: string | null;
      category_id: string;
      amount_paisa: number;
      expense_date: string;
      description: string;
      receipt_reference: string | null;
      status: string;
      recorded_by: string;
      created_at: string;
      category_name: string;
      property_name: string;
      unit_number: string | null;
    }>;

    return {
      success: true,
      data: {
        expenses,
        pagination: {
          page: query.page,
          pageSize: query.pageSize,
          total: total.count,
          totalPages: Math.ceil(total.count / query.pageSize),
        },
      },
    };
  });

  app.post('/api/expenses', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'property_manager', 'accountant', 'staff']);
    const input = z.object({
      propertyId: z.string().uuid(),
      unitId: z.string().uuid().optional().nullable(),
      categoryId: z.string().uuid(),
      amountPaisa: z.number().int().min(1),
      expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      description: z.string().min(2).max(500),
      receiptReference: z.string().optional(),
    }).parse(request.body);
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    // Verify property belongs to organization
    const property = db.prepare('SELECT id FROM properties WHERE id = ? AND organization_id = ?')
      .get(input.propertyId, user.organization_id);

    if (!property) {
      return reply.code(400).send({ success: false, error: 'Invalid property' });
    }

    // Verify category belongs to organization
    const category = db.prepare('SELECT id FROM expense_categories WHERE id = ? AND organization_id = ?')
      .get(input.categoryId, user.organization_id);

    if (!category) {
      return reply.code(400).send({ success: false, error: 'Invalid category' });
    }

    // Verify unit if provided
    if (input.unitId) {
      const unit = db.prepare(`
        SELECT ru.id FROM rental_units ru
        JOIN floors f ON ru.floor_id = f.id
        JOIN buildings b ON f.building_id = b.id
        WHERE ru.id = ? AND b.property_id = ? AND ru.organization_id = ?
      `).get(input.unitId, input.propertyId, user.organization_id);

      if (!unit) {
        return reply.code(400).send({ success: false, error: 'Invalid unit for this property' });
      }
    }

    const expenseId = generateId();
    db.prepare(`
      INSERT INTO expenses (id, organization_id, property_id, unit_id, category_id, amount_paisa, expense_date, description, receipt_reference, status, recorded_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      expenseId,
      user.organization_id,
      input.propertyId,
      input.unitId || null,
      input.categoryId,
      input.amountPaisa,
      input.expenseDate,
      input.description,
      input.receiptReference || null,
      'recorded',
      user.id,
      now,
      now
    );

    auditLog(user.organization_id, user.id, 'expense', expenseId, 'create', null, input);

    return { success: true, data: { expenseId } };
  });

  app.patch('/api/expenses/:expenseId', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'accountant']);
    const params = z.object({ expenseId: z.string().uuid() }).parse(request.params);
    const input = z.object({
      status: z.enum(['recorded', 'voided']).optional(),
      amountPaisa: z.number().int().min(1).optional(),
      description: z.string().min(2).max(500).optional(),
      expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    }).parse(request.body);
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    const expense = db.prepare('SELECT * FROM expenses WHERE id = ? AND organization_id = ?')
      .get(params.expenseId, user.organization_id) as {
      id: string;
      organization_id: string;
      property_id: string;
      unit_id: string | null;
      category_id: string;
      amount_paisa: number;
      expense_date: string;
      description: string;
      receipt_reference: string | null;
      status: string;
      recorded_by: string;
      created_at: string;
    } | null;

    if (!expense) {
      return reply.code(404).send({ success: false, error: 'Expense not found' });
    }

    if (expense.status === 'voided') {
      return reply.code(400).send({ success: false, error: 'Voided expenses cannot be modified' });
    }

    const updates: string[] = [];
    const values: unknown[] = [];

    for (const [key, value] of Object.entries(input)) {
      if (value !== undefined) {
        const dbKey = key.replace(/([A-Z])/g, '_$1').toLowerCase();
        updates.push(`${dbKey} = ?`);
        values.push(value);
      }
    }

    if (updates.length > 0) {
      updates.push('updated_at = ?');
      values.push(now);
      values.push(params.expenseId);
      db.prepare(`UPDATE expenses SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    }

    auditLog(user.organization_id, user.id, 'expense', params.expenseId, 'update', expense, input);

    return { success: true, message: 'Expense updated' };
  });
}