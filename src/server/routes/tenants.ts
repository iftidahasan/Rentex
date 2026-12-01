import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { getDatabase, withTransaction, auditLog } from '../db/database.js';
import { generateId, getCurrentDateTimeInDhaka, formatCurrency } from '../../shared/utils.js';
import { requireOrgAccess, requireRole } from '../utils/auth.js';
import { tenantSchema, rentalAgreementSchema } from '../utils/validation.js';

export async function tenantRoutes(app: FastifyInstance) {
  // ========== Tenants ==========
  app.get('/api/tenants', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const db = getDatabase();

    const query = z.object({
      status: z.enum(['active', 'inactive', 'moved_out']).optional(),
      search: z.string().optional(),
    }).parse(request.query);

    let sql = 'SELECT * FROM tenants WHERE organization_id = ?';
    const params: unknown[] = [user.organization_id];

    if (query.status) {
      sql += ' AND status = ?';
      params.push(query.status);
    }
    if (query.search) {
      sql += ' AND (name LIKE ? OR phone LIKE ? OR email LIKE ?)';
      const searchTerm = `%${query.search}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }

    sql += ' ORDER BY created_at DESC';

    const tenants = db.prepare(sql).all(...params);

    return { success: true, data: { tenants } };
  });

  // ========== Enhanced Tenant Profile ==========
  app.get('/api/tenants/:tenantId', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const params = z.object({ tenantId: z.string().uuid() }).parse(request.params);
    const db = getDatabase();

    const tenant = db.prepare('SELECT * FROM tenants WHERE id = ? AND organization_id = ?')
      .get(params.tenantId, user.organization_id);

    if (!tenant) {
      return reply.code(404).send({ success: false, error: 'Tenant not found' });
    }

    // Get all agreements (current and historical) with full details
    interface AgreementRow {
      id: string;
      organization_id: string;
      unit_id: string;
      tenant_id: string;
      start_date: string;
      end_date: string | null;
      monthly_rent_paisa: number;
      security_deposit_paisa: number;
      rent_due_day: number;
      billing_day: number;
      status: string;
      terms: string | null;
      notes: string | null;
      created_at: string;
      updated_at: string;
      unit_number: string;
      unit_type: string;
      unit_rent: number;
      unit_deposit: number;
      building_name: string;
      property_name: string;
      floor_label: string;
    }
    const agreements = db.prepare(`
      SELECT ra.*, ru.unit_number, ru.unit_type, ru.monthly_rent_paisa as unit_rent, ru.security_deposit_paisa as unit_deposit,
        b.name as building_name, p.name as property_name, f.floor_label
      FROM rental_agreements ra
      JOIN rental_units ru ON ra.unit_id = ru.id
      JOIN floors f ON ru.floor_id = f.id
      JOIN buildings b ON f.building_id = b.id
      JOIN properties p ON b.property_id = p.id
      WHERE ra.tenant_id = ? AND ra.organization_id = ?
      ORDER BY ra.start_date DESC
    `).all(params.tenantId, user.organization_id) as AgreementRow[];

    // Get all invoices for this tenant's agreements
    const agreementIds = agreements.map((a: any) => a.id);
    interface InvoiceRow {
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
      unit_id: string;
      unit_number: string;
      building_name: string;
      property_name: string;
    }
    let invoices: InvoiceRow[] = [];
    if (agreementIds.length > 0) {
      const placeholders = agreementIds.map(() => '?').join(',');
      invoices = db.prepare(`
        SELECT ri.*, ra.id as agreement_id, ra.unit_id, ru.unit_number, b.name as building_name, p.name as property_name
        FROM rent_invoices ri
        JOIN rental_agreements ra ON ri.agreement_id = ra.id
        JOIN rental_units ru ON ra.unit_id = ru.id
        JOIN floors f ON ru.floor_id = f.id
        JOIN buildings b ON f.building_id = b.id
        JOIN properties p ON b.property_id = p.id
        WHERE ri.agreement_id IN (${placeholders}) AND ri.organization_id = ?
        ORDER BY ri.billing_period_start DESC
      `).all(...agreementIds, user.organization_id) as InvoiceRow[];
    }

    // Get all payments for this tenant
    interface PaymentRow {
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
      billing_period_start: string | null;
      billing_period_end: string | null;
      invoice_total: number;
      agreement_id: string;
      unit_number: string;
      building_name: string;
      property_name: string;
    }
    const payments = db.prepare(`
      SELECT p.*, ri.billing_period_start, ri.billing_period_end, ri.total_paisa as invoice_total,
        ra.id as agreement_id, ru.unit_number, b.name as building_name, p2.name as property_name
      FROM payments p
      LEFT JOIN rent_invoices ri ON p.invoice_id = ri.id
      LEFT JOIN rental_agreements ra ON (ri.agreement_id = ra.id OR (p.invoice_id IS NULL AND ra.tenant_id = p.tenant_id AND ra.status = 'active' AND ra.unit_id = (
        SELECT unit_id FROM rental_agreements WHERE tenant_id = p.tenant_id AND organization_id = p.organization_id AND status = 'active' LIMIT 1
      )))
      LEFT JOIN rental_units ru ON ra.unit_id = ru.id
      LEFT JOIN floors f ON ru.floor_id = f.id
      LEFT JOIN buildings b ON f.building_id = b.id
      LEFT JOIN properties p2 ON b.property_id = p2.id
      WHERE p.tenant_id = ? AND p.organization_id = ?
      ORDER BY p.paid_at DESC
    `).all(params.tenantId, user.organization_id) as PaymentRow[];

    // Build security deposit ledger per agreement
    const depositLedger = agreements.map((ag: any) => {
      const agPayments = payments.filter((p: any) => p.agreement_id === ag.id);
      const depositPayments = agPayments.filter((p: any) => p.invoice_id === null);
      const depositReceived = depositPayments.reduce((sum: number, p: any) => sum + p.amount_paisa, 0);
      const depositRequired = ag.security_deposit_paisa || 0;
      const depositOutstanding = Math.max(0, depositRequired - depositReceived);
      const depositStatus = depositReceived === 0 ? 'unpaid' : depositReceived >= depositRequired ? 'paid' : 'partial';

      return {
        agreementId: ag.id,
        agreementStartDate: ag.start_date,
        agreementEndDate: ag.end_date,
        unitNumber: ag.unit_number,
        propertyName: ag.property_name,
        buildingName: ag.building_name,
        floorLabel: ag.floor_label,
        depositRequired,
        depositReceived,
        depositOutstanding,
        depositStatus,
        depositTransactions: depositPayments.map((p: any) => ({
          id: p.id,
          amountPaisa: p.amount_paisa,
          paymentMethod: p.payment_method,
          transactionReference: p.transaction_reference,
          paidAt: p.paid_at,
          status: p.status,
        })),
      };
    });

    // Build chronological transaction ledger
    const allTransactions: any[] = [];

    // Add invoices as "billed" transactions
    for (const inv of invoices) {
      const invPayments = payments.filter((p: any) => p.invoice_id === inv.id);
      const paid = invPayments.reduce((sum: number, p: any) => sum + p.amount_paisa, 0);
      const outstanding = Math.max(0, inv.total_paisa - paid);

      allTransactions.push({
        id: inv.id,
        type: 'invoice',
        date: inv.issue_date,
        billingPeriodStart: inv.billing_period_start,
        billingPeriodEnd: inv.billing_period_end,
        dueDate: inv.due_date,
        description: `Rent invoice for ${inv.billing_period_start} to ${inv.billing_period_end}`,
        amountPaisa: inv.total_paisa,
        paidPaisa: paid,
        outstandingPaisa: outstanding,
        status: inv.status,
        agreementId: inv.agreement_id,
        unitNumber: inv.unit_number,
        propertyName: inv.property_name,
        buildingName: inv.building_name,
        invoice: inv,
      });
    }

    // Add payments as "payment" transactions
    for (const pay of payments) {
      allTransactions.push({
        id: pay.id,
        type: pay.invoice_id ? 'rent_payment' : 'deposit_payment',
        date: pay.paid_at,
        description: pay.invoice_id
          ? `Payment for ${pay.billing_period_start} to ${pay.billing_period_end}`
          : `Security deposit payment`,
        amountPaisa: pay.amount_paisa,
        paymentMethod: pay.payment_method,
        transactionReference: pay.transaction_reference,
        status: pay.status,
        agreementId: pay.agreement_id,
        unitNumber: pay.unit_number,
        propertyName: pay.property_name,
        buildingName: pay.building_name,
        invoiceId: pay.invoice_id,
        billingPeriodStart: pay.billing_period_start,
        billingPeriodEnd: pay.billing_period_end,
        recordedBy: pay.recorded_by,
      });
    }

    // Add expenses charged to tenant (if any)
    // Note: expenses table doesn't directly link to tenant, but to unit/property
    // We could add tenant charge expenses here if needed

    // Sort chronologically (newest first)
    allTransactions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    // Financial summary
    const totalBilled = invoices.reduce((sum: number, inv: any) => sum + inv.total_paisa, 0);
    const totalCollected = payments
      .filter((p: any) => p.invoice_id && p.status === 'posted')
      .reduce((sum: number, p: any) => sum + p.amount_paisa, 0);
    const totalDepositRequired = agreements.reduce((sum: number, ag: any) => sum + (ag.security_deposit_paisa || 0), 0);
    const totalDepositReceived = payments
      .filter((p: any) => !p.invoice_id && p.status === 'posted')
      .reduce((sum: number, p: any) => sum + p.amount_paisa, 0);
    const totalOutstanding = invoices.reduce((sum: number, inv: any) => {
      const paid = payments.filter((p: any) => p.invoice_id === inv.id && p.status === 'posted')
        .reduce((s: number, p: any) => s + p.amount_paisa, 0);
      return sum + Math.max(0, inv.total_paisa - paid);
    }, 0);
    const depositOutstanding = Math.max(0, totalDepositRequired - totalDepositReceived);

    // Active agreement (most recent active)
    const activeAgreement = agreements.find((a: any) => a.status === 'active');

    return {
      success: true,
      data: {
        tenant,
        agreements,
        activeAgreement,
        depositLedger,
        transactions: allTransactions,
        summary: {
          totalBilled,
          totalCollected,
          totalOutstanding,
          totalDepositRequired,
          totalDepositReceived,
          depositOutstanding,
          agreementCount: agreements.length,
          activeAgreementCount: agreements.filter((a: any) => a.status === 'active').length,
        },
      },
    };
  });

  // ========== Atomic Tenant Onboarding ==========
  const onboardSchema = z.object({
    // Tenant (either existing or new)
    tenantId: z.string().uuid().optional(),
    tenant: z.object({
      name: z.string().min(1),
      phone: z.string().min(1),
      email: z.string().email().optional().nullable(),
      idReference: z.string().optional().nullable(),
      emergencyContact: z.string().optional().nullable(),
    }).optional(),
    // Property & Unit
    unitId: z.string().uuid(),
    // Tenancy & Agreement
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
    monthlyRentPaisa: z.number().int().positive(),
    securityDepositPaisa: z.number().int().nonnegative(),
    rentDueDay: z.number().int().min(1).max(31),
    billingDay: z.number().int().min(1).max(31).default(1),
    terms: z.string().optional().nullable(),
    notes: z.string().optional().nullable(),
    // Security Deposit & Initial Charges
    depositDuePaisa: z.number().int().nonnegative(),
    depositReceivedPaisa: z.number().int().nonnegative().default(0),
    depositPaymentMethod: z.enum(['cash', 'bank', 'bkash', 'nagad', 'other']).optional(),
    depositTransactionRef: z.string().optional().nullable(),
  });

  app.post('/api/tenants/onboard', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'property_manager']);
    const input = onboardSchema.parse(request.body);
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    return withTransaction((database) => {
      // 1. Resolve or create tenant
      let tenantId = input.tenantId;

      if (!tenantId) {
        // Create new tenant
        tenantId = generateId();
        database.prepare(`
          INSERT INTO tenants (id, organization_id, name, phone, email, id_reference, emergency_contact, status, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          tenantId,
          user.organization_id,
          input.tenant!.name,
          input.tenant!.phone,
          input.tenant!.email || null,
          input.tenant!.idReference || null,
          input.tenant!.emergencyContact || null,
          'active',
          now,
          now
        );
        auditLog(user.organization_id, user.id, 'tenant', tenantId, 'create', null, input.tenant);
      } else {
        // Verify existing tenant belongs to organization
        const existingTenant = database.prepare('SELECT id FROM tenants WHERE id = ? AND organization_id = ?')
          .get(tenantId, user.organization_id);
        if (!existingTenant) {
          throw new Error('Invalid tenant');
        }
      }

      // 2. Verify unit is vacant and belongs to organization
      const unit = database.prepare(`
        SELECT ru.*, ra.id as active_agreement_id
        FROM rental_units ru
        LEFT JOIN rental_agreements ra ON ru.id = ra.unit_id AND ra.status = 'active'
        WHERE ru.id = ? AND ru.organization_id = ?
      `).get(input.unitId, user.organization_id) as { id: string; occupancy_status: string; active_agreement_id: string | null } | undefined;

      if (!unit) {
        throw new Error('Invalid unit');
      }
      if (unit.active_agreement_id) {
        throw new Error('Unit already has an active agreement');
      }
      if (unit.occupancy_status !== 'vacant') {
        throw new Error('Unit is not available for rent');
      }

      // 3. Create rental agreement
      const agreementId = generateId();
      database.prepare(`
        INSERT INTO rental_agreements (id, organization_id, unit_id, tenant_id, start_date, end_date, monthly_rent_paisa, security_deposit_paisa, rent_due_day, billing_day, status, terms, notes, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        agreementId,
        user.organization_id,
        input.unitId,
        tenantId,
        input.startDate,
        input.endDate || null,
        input.monthlyRentPaisa,
        input.securityDepositPaisa,
        input.rentDueDay,
        input.billingDay,
        'active',
        input.terms || null,
        input.notes || null,
        now,
        now
      );

      // 4. Update unit occupancy
      database.prepare(`
        UPDATE rental_units SET occupancy_status = ?, updated_at = ? WHERE id = ?
      `).run('occupied', now, input.unitId);

      // 5. Record security deposit if received
      let depositPaymentId: string | null = null;
      if (input.depositReceivedPaisa > 0) {
        depositPaymentId = generateId();
        database.prepare(`
          INSERT INTO payments (id, organization_id, tenant_id, invoice_id, amount_paisa, payment_method, transaction_reference, paid_at, status, recorded_by, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          depositPaymentId,
          user.organization_id,
          tenantId,
          null, // No invoice for deposit
          input.depositReceivedPaisa,
          input.depositPaymentMethod || 'cash',
          input.depositTransactionRef || null,
          now,
          'posted',
          user.id,
          now,
          now
        );
      }

      // 6. Audit log
      auditLog(user.organization_id, user.id, 'tenant', tenantId, 'onboard', null, {
        unitId: input.unitId,
        agreementId,
        startDate: input.startDate,
        monthlyRentPaisa: input.monthlyRentPaisa,
        securityDepositPaisa: input.securityDepositPaisa,
        depositReceivedPaisa: input.depositReceivedPaisa,
      });
      auditLog(user.organization_id, user.id, 'rental_agreement', agreementId, 'create', null, {
        unitId: input.unitId,
        tenantId,
        startDate: input.startDate,
        monthlyRentPaisa: input.monthlyRentPaisa,
        securityDepositPaisa: input.securityDepositPaisa,
      });

      return {
        success: true,
        data: {
          tenantId,
          agreementId,
          unitId: input.unitId,
          depositPaymentId,
        },
      };
    });
  });

  app.post('/api/tenants', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'property_manager', 'staff']);
    const input = tenantSchema.parse(request.body);
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    const tenantId = generateId();
    db.prepare(`
      INSERT INTO tenants (id, organization_id, name, phone, email, id_reference, emergency_contact, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(tenantId, user.organization_id, input.name, input.phone, input.email || null, input.idReference || null, input.emergencyContact || null, 'active', now, now);

    auditLog(user.organization_id, user.id, 'tenant', tenantId, 'create', null, input);

    return { success: true, data: { tenantId } };
  });

  app.patch('/api/tenants/:tenantId', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'property_manager', 'staff']);
    const params = z.object({ tenantId: z.string().uuid() }).parse(request.params);
    const input = tenantSchema.partial().extend({ status: z.enum(['active', 'inactive', 'moved_out']).optional() }).parse(request.body);
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    const tenant = db.prepare('SELECT * FROM tenants WHERE id = ? AND organization_id = ?')
      .get(params.tenantId, user.organization_id) as {
      id: string;
      organization_id: string;
      name: string;
      phone: string;
      email: string | null;
      id_reference: string | null;
      emergency_contact: string | null;
      status: string;
      created_at: string;
      updated_at: string;
    } | null;

    if (!tenant) {
      return reply.code(404).send({ success: false, error: 'Tenant not found' });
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
      values.push(params.tenantId);
      db.prepare(`UPDATE tenants SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    }

    auditLog(user.organization_id, user.id, 'tenant', params.tenantId, 'update', tenant, input);

    return { success: true, message: 'Tenant updated' };
  });

  app.post('/api/tenants/:tenantId/move-out', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'property_manager']);
    const params = z.object({ tenantId: z.string().uuid() }).parse(request.params);
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    const tenant = db.prepare('SELECT id, status FROM tenants WHERE id = ? AND organization_id = ?')
      .get(params.tenantId, user.organization_id) as { id: string; status: string } | undefined;

    if (!tenant) {
      return reply.code(404).send({ success: false, error: 'Tenant not found' });
    }

    return withTransaction((database) => {
      const activeAgreements = database.prepare(`
        SELECT id, unit_id FROM rental_agreements WHERE tenant_id = ? AND organization_id = ? AND status = 'active'
      `).all(params.tenantId, user.organization_id) as Array<{ id: string; unit_id: string }>;

      for (const ag of activeAgreements) {
        database.prepare(`UPDATE rental_agreements SET status = 'terminated', updated_at = ? WHERE id = ?`)
          .run(now, ag.id);
        database.prepare(`UPDATE rental_units SET occupancy_status = 'vacant', updated_at = ? WHERE id = ?`)
          .run(now, ag.unit_id);
        auditLog(user.organization_id, user.id, 'rental_agreement', ag.id, 'terminate', { status: 'active' }, { status: 'terminated' });
      }

      database.prepare(`UPDATE tenants SET status = 'moved_out', updated_at = ? WHERE id = ?`)
        .run(now, params.tenantId);
      auditLog(user.organization_id, user.id, 'tenant', params.tenantId, 'move_out', { status: tenant.status }, { status: 'moved_out' });

      return { success: true, message: 'Tenant moved out and active agreements terminated' };
    });
  });

  app.delete('/api/tenants/:tenantId', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin']);
    const params = z.object({ tenantId: z.string().uuid() }).parse(request.params);
    const db = getDatabase();

    const tenant = db.prepare('SELECT * FROM tenants WHERE id = ? AND organization_id = ?')
      .get(params.tenantId, user.organization_id) as Record<string, unknown> | undefined;

    if (!tenant) {
      return reply.code(404).send({ success: false, error: 'Tenant not found' });
    }

    const hasAgreement = db.prepare('SELECT id FROM rental_agreements WHERE tenant_id = ? LIMIT 1').get(params.tenantId);
    const hasPayment = db.prepare('SELECT id FROM payments WHERE tenant_id = ? LIMIT 1').get(params.tenantId);
    if (hasAgreement || hasPayment) {
      return reply.code(400).send({
        success: false,
        error: 'Cannot delete tenant with agreement or payment history. Use Move Out instead.',
      });
    }

    db.prepare('DELETE FROM tenants WHERE id = ? AND organization_id = ?').run(params.tenantId, user.organization_id);
    auditLog(user.organization_id, user.id, 'tenant', params.tenantId, 'delete', tenant, null);

    return { success: true, message: 'Tenant deleted' };
  });

  // ========== Rental Agreements ==========
  app.get('/api/agreements', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const db = getDatabase();

    const query = z.object({
      status: z.enum(['active', 'expired', 'terminated', 'pending']).optional(),
      unitId: z.string().uuid().optional(),
      tenantId: z.string().uuid().optional(),
    }).parse(request.query);

    let sql = `
      SELECT ra.*, ru.unit_number, ru.monthly_rent_paisa as unit_rent, t.name as tenant_name, t.phone as tenant_phone,
        b.name as building_name, p.name as property_name
      FROM rental_agreements ra
      JOIN rental_units ru ON ra.unit_id = ru.id
      JOIN tenants t ON ra.tenant_id = t.id
      JOIN floors f ON ru.floor_id = f.id
      JOIN buildings b ON f.building_id = b.id
      JOIN properties p ON b.property_id = p.id
      WHERE ra.organization_id = ?
    `;
    const params: unknown[] = [user.organization_id];

    if (query.status) {
      sql += ' AND ra.status = ?';
      params.push(query.status);
    }
    if (query.unitId) {
      sql += ' AND ra.unit_id = ?';
      params.push(query.unitId);
    }
    if (query.tenantId) {
      sql += ' AND ra.tenant_id = ?';
      params.push(query.tenantId);
    }

    sql += ' ORDER BY ra.start_date DESC';

    const agreements = db.prepare(sql).all(...params);

    return { success: true, data: { agreements } };
  });

  app.get('/api/agreements/:agreementId', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const params = z.object({ agreementId: z.string().uuid() }).parse(request.params);
    const db = getDatabase();

    const agreement = db.prepare(`
      SELECT ra.*, ru.unit_number, ru.monthly_rent_paisa as unit_rent, ru.security_deposit_paisa as unit_deposit,
        t.name as tenant_name, t.phone as tenant_phone, t.email as tenant_email,
        b.name as building_name, p.name as property_name
      FROM rental_agreements ra
      JOIN rental_units ru ON ra.unit_id = ru.id
      JOIN tenants t ON ra.tenant_id = t.id
      JOIN floors f ON ru.floor_id = f.id
      JOIN buildings b ON f.building_id = b.id
      JOIN properties p ON b.property_id = p.id
      WHERE ra.id = ? AND ra.organization_id = ?
    `).get(params.agreementId, user.organization_id);

    if (!agreement) {
      return reply.code(404).send({ success: false, error: 'Agreement not found' });
    }

    // Get invoices
    const invoices = db.prepare(`
      SELECT * FROM rent_invoices WHERE agreement_id = ? ORDER BY billing_period_start DESC
    `).all(params.agreementId);

    // Get payments
    const payments = db.prepare(`
      SELECT p.*, ri.billing_period_start, ri.billing_period_end
      FROM payments p
      JOIN rent_invoices ri ON p.invoice_id = ri.id
      WHERE ri.agreement_id = ? AND p.status = 'posted'
      ORDER BY p.paid_at DESC
    `).all(params.agreementId);

    return { success: true, data: { agreement, invoices, payments } };
  });

  app.post('/api/agreements', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'property_manager']);
    const input = rentalAgreementSchema.parse(request.body);
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    // Verify unit belongs to organization and is vacant
    const unit = db.prepare(`
      SELECT ru.*, ra.id as active_agreement_id
      FROM rental_units ru
      LEFT JOIN rental_agreements ra ON ru.id = ra.unit_id AND ra.status = 'active'
      WHERE ru.id = ? AND ru.organization_id = ?
    `).get(input.unitId, user.organization_id) as { id: string; occupancy_status: string; active_agreement_id: string | null } | undefined;

    if (!unit) {
      return reply.code(400).send({ success: false, error: 'Invalid unit' });
    }

    if (unit.active_agreement_id) {
      return reply.code(400).send({ success: false, error: 'Unit already has an active agreement' });
    }

    // Verify tenant belongs to organization
    const tenant = db.prepare('SELECT id FROM tenants WHERE id = ? AND organization_id = ?')
      .get(input.tenantId, user.organization_id);

    if (!tenant) {
      return reply.code(400).send({ success: false, error: 'Invalid tenant' });
    }

    return withTransaction((database) => {
      const agreementId = generateId();
      database.prepare(`
        INSERT INTO rental_agreements (id, organization_id, unit_id, tenant_id, start_date, end_date, monthly_rent_paisa, security_deposit_paisa, rent_due_day, billing_day, status, terms, notes, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        agreementId,
        user.organization_id,
        input.unitId,
        input.tenantId,
        input.startDate,
        input.endDate || null,
        input.monthlyRentPaisa,
        input.securityDepositPaisa,
        input.rentDueDay,
        input.billingDay,
        'active',
        input.terms || null,
        input.notes || null,
        now,
        now
      );

      // Update unit occupancy
      database.prepare(`
        UPDATE rental_units SET occupancy_status = ?, updated_at = ? WHERE id = ?
      `).run('occupied', now, input.unitId);

      auditLog(user.organization_id, user.id, 'rental_agreement', agreementId, 'create', null, input);

      return { success: true, data: { agreementId } };
    });
  });

  app.patch('/api/agreements/:agreementId', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'property_manager']);
    const params = z.object({ agreementId: z.string().uuid() }).parse(request.params);
    const input = rentalAgreementSchema.partial().extend({ status: z.enum(['active', 'expired', 'terminated', 'pending']).optional() }).parse(request.body);
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    const agreement = db.prepare('SELECT * FROM rental_agreements WHERE id = ? AND organization_id = ?')
      .get(params.agreementId, user.organization_id) as {
      id: string;
      organization_id: string;
      unit_id: string;
      tenant_id: string;
      start_date: string;
      end_date: string | null;
      monthly_rent_paisa: number;
      security_deposit_paisa: number;
      rent_due_day: number;
      billing_day: number;
      status: string;
      terms: string | null;
      notes: string | null;
      created_at: string;
      updated_at: string;
    } | null;

    if (!agreement) {
      return reply.code(404).send({ success: false, error: 'Agreement not found' });
    }

    if (input.unitId && input.unitId !== agreement.unit_id) {
      const targetUnit = db.prepare(`
        SELECT ru.id, ra.id as active_agreement_id
        FROM rental_units ru
        LEFT JOIN rental_agreements ra ON ru.id = ra.unit_id AND ra.status = 'active' AND ra.id != ?
        WHERE ru.id = ? AND ru.organization_id = ?
      `).get(params.agreementId, input.unitId, user.organization_id) as { id: string; active_agreement_id: string | null } | undefined;

      if (!targetUnit) {
        return reply.code(400).send({ success: false, error: 'Invalid unit' });
      }
      if (targetUnit.active_agreement_id) {
        return reply.code(400).send({ success: false, error: 'Target unit already has an active agreement' });
      }
    }

    if (input.tenantId && input.tenantId !== agreement.tenant_id) {
      const targetTenant = db.prepare('SELECT id FROM tenants WHERE id = ? AND organization_id = ?')
        .get(input.tenantId, user.organization_id);
      if (!targetTenant) {
        return reply.code(400).send({ success: false, error: 'Invalid tenant' });
      }
    }

    // If terminating or expiring an active agreement, free the unit
    if ((input.status === 'terminated' || input.status === 'expired') && agreement.status === 'active') {
      return withTransaction((database) => {
        database.prepare(`
          UPDATE rental_agreements SET status = ?, updated_at = ? WHERE id = ?
        `).run(input.status, now, params.agreementId);

        database.prepare(`
          UPDATE rental_units SET occupancy_status = ?, updated_at = ? WHERE id = ?
        `).run('vacant', now, agreement.unit_id);

        auditLog(user.organization_id, user.id, 'rental_agreement', params.agreementId, 'terminate', agreement, { status: input.status });

        return { success: true, message: `Agreement ${input.status}` };
      });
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
      values.push(params.agreementId);
      db.prepare(`UPDATE rental_agreements SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    }

    auditLog(user.organization_id, user.id, 'rental_agreement', params.agreementId, 'update', agreement, input);

    return { success: true, message: 'Agreement updated' };
  });

  // Get vacant units for agreement creation
  app.get('/api/units/vacant', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const db = getDatabase();

    const units = db.prepare(`
      SELECT ru.id, ru.unit_number, ru.monthly_rent_paisa, ru.security_deposit_paisa,
        f.floor_label, b.name as building_name, p.name as property_name
      FROM rental_units ru
      JOIN floors f ON ru.floor_id = f.id
      JOIN buildings b ON f.building_id = b.id
      JOIN properties p ON b.property_id = p.id
      WHERE ru.organization_id = ? AND ru.occupancy_status = 'vacant'
      ORDER BY p.name, b.name, f.sort_order, ru.unit_number
    `).all(user.organization_id);

    return { success: true, data: { units } };
  });
}