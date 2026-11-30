import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { getDatabase, auditLog } from '../db/database.js';
import { generateId, getCurrentDateTimeInDhaka } from '../../shared/utils.js';
import { normalizeBangladeshPhone } from '../../shared/phone.js';
import { buildReminderMessage, buildWhatsAppUrl } from '../../shared/reminders.js';
import { requireOrgAccess, requireRole } from '../utils/auth.js';

interface InvoiceReminderRow {
  id: string;
  organization_id: string;
  billing_period_start: string;
  billing_period_end: string;
  due_date: string;
  total_paisa: number;
  status: string;
  tenant_id: string;
  tenant_name: string;
  tenant_phone: string;
  unit_number: string;
  building_name: string;
  property_name: string;
  organization_name: string;
}

function getInvoiceContext(organizationId: string, invoiceId: string) {
  const db = getDatabase();
  const row = db.prepare(`
    SELECT ri.id, ri.organization_id, ri.billing_period_start, ri.billing_period_end,
      ri.due_date, ri.total_paisa, ri.status,
      t.id as tenant_id, t.name as tenant_name, t.phone as tenant_phone,
      ru.unit_number, b.name as building_name, p.name as property_name,
      o.name as organization_name
    FROM rent_invoices ri
    JOIN rental_agreements ra ON ri.agreement_id = ra.id
    JOIN tenants t ON ra.tenant_id = t.id
    JOIN rental_units ru ON ra.unit_id = ru.id
    JOIN floors f ON ru.floor_id = f.id
    JOIN buildings b ON f.building_id = b.id
    JOIN properties p ON b.property_id = p.id
    JOIN organizations o ON ri.organization_id = o.id
    WHERE ri.id = ? AND ri.organization_id = ?
  `).get(invoiceId, organizationId) as InvoiceReminderRow | undefined;

  if (!row) return null;

  const paid = db.prepare(`
    SELECT COALESCE(SUM(amount_paisa), 0) as paid
    FROM payments
    WHERE invoice_id = ? AND status = 'posted'
  `).get(invoiceId) as { paid: number };

  const outstandingPaisa = Math.max(0, row.total_paisa - paid.paid);
  const eligibleStatuses = ['issued', 'partial', 'overdue'];
  const eligible = eligibleStatuses.includes(row.status) && outstandingPaisa > 0;

  let ineligibleReason: string | null = null;
  if (!eligibleStatuses.includes(row.status)) {
    ineligibleReason = `Invoice status is ${row.status}. Only issued, partial, or overdue invoices can be reminded.`;
  } else if (outstandingPaisa <= 0) {
    ineligibleReason = 'Invoice has zero outstanding balance.';
  }

  return { row, paidPaisa: paid.paid, outstandingPaisa, eligible, ineligibleReason };
}

export async function reminderRoutes(app: FastifyInstance) {
  app.get('/api/invoices/:invoiceId/reminder-context', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const params = z.object({ invoiceId: z.string().uuid() }).parse(request.params);
    const db = getDatabase();

    const ctx = getInvoiceContext(user.organization_id, params.invoiceId);
    if (!ctx) {
      return reply.code(404).send({ success: false, error: 'Invoice not found' });
    }

    const phone = normalizeBangladeshPhone(ctx.row.tenant_phone);
    const templates = {
      en: buildReminderMessage({
        lang: 'en',
        tenantName: ctx.row.tenant_name,
        propertyName: ctx.row.property_name,
        buildingName: ctx.row.building_name,
        unitNumber: ctx.row.unit_number,
        billingPeriodStart: ctx.row.billing_period_start,
        outstandingPaisa: ctx.outstandingPaisa,
        dueDate: ctx.row.due_date,
        organizationName: ctx.row.organization_name,
      }),
      bn: buildReminderMessage({
        lang: 'bn',
        tenantName: ctx.row.tenant_name,
        propertyName: ctx.row.property_name,
        buildingName: ctx.row.building_name,
        unitNumber: ctx.row.unit_number,
        billingPeriodStart: ctx.row.billing_period_start,
        outstandingPaisa: ctx.outstandingPaisa,
        dueDate: ctx.row.due_date,
        organizationName: ctx.row.organization_name,
      }),
    };

    const history = db.prepare(`
      SELECT rr.*, u.name as initiated_by_name
      FROM rent_reminders rr
      JOIN users u ON rr.initiated_by = u.id
      WHERE rr.invoice_id = ? AND rr.organization_id = ?
      ORDER BY rr.created_at DESC
    `).all(params.invoiceId, user.organization_id);

    return {
      success: true,
      data: {
        eligible: ctx.eligible,
        ineligibleReason: ctx.ineligibleReason,
        invoice: {
          id: ctx.row.id,
          status: ctx.row.status,
          totalPaisa: ctx.row.total_paisa,
          paidPaisa: ctx.paidPaisa,
          outstandingPaisa: ctx.outstandingPaisa,
          dueDate: ctx.row.due_date,
          billingPeriodStart: ctx.row.billing_period_start,
          tenantName: ctx.row.tenant_name,
          unitNumber: ctx.row.unit_number,
          buildingName: ctx.row.building_name,
          propertyName: ctx.row.property_name,
          organizationName: ctx.row.organization_name,
        },
        phone: {
          raw: ctx.row.tenant_phone,
          valid: phone.valid,
          normalized: phone.normalized,
          display: phone.display,
          error: phone.error || null,
        },
        templates,
        sms: {
          enabled: false,
          label: 'Coming Soon',
        },
        history,
      },
    };
  });

  app.get('/api/invoices/:invoiceId/reminders', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const params = z.object({ invoiceId: z.string().uuid() }).parse(request.params);
    const db = getDatabase();

    const invoice = db.prepare('SELECT id FROM rent_invoices WHERE id = ? AND organization_id = ?')
      .get(params.invoiceId, user.organization_id);

    if (!invoice) {
      return reply.code(404).send({ success: false, error: 'Invoice not found' });
    }

    const history = db.prepare(`
      SELECT rr.*, u.name as initiated_by_name
      FROM rent_reminders rr
      JOIN users u ON rr.initiated_by = u.id
      WHERE rr.invoice_id = ? AND rr.organization_id = ?
      ORDER BY rr.created_at DESC
    `).all(params.invoiceId, user.organization_id);

    return { success: true, data: { history } };
  });

  app.post('/api/invoices/:invoiceId/reminders/whatsapp', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'property_manager', 'accountant', 'staff']);
    const params = z.object({ invoiceId: z.string().uuid() }).parse(request.params);
    const input = z.object({
      language: z.enum(['en', 'bn']).default('en'),
      messageText: z.string().min(1).max(2000),
    }).parse(request.body);
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    const ctx = getInvoiceContext(user.organization_id, params.invoiceId);
    if (!ctx) {
      return reply.code(404).send({ success: false, error: 'Invoice not found' });
    }
    if (!ctx.eligible) {
      return reply.code(400).send({
        success: false,
        error: ctx.ineligibleReason || 'Invoice is not eligible for a reminder',
      });
    }

    const phone = normalizeBangladeshPhone(ctx.row.tenant_phone);
    if (!phone.valid || !phone.normalized) {
      return reply.code(400).send({
        success: false,
        error: phone.error || 'Invalid tenant phone number',
      });
    }

    const reminderId = generateId();
    db.prepare(`
      INSERT INTO rent_reminders (id, organization_id, invoice_id, tenant_id, channel, language, phone_normalized, message_text, status, initiated_by, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      reminderId,
      user.organization_id,
      ctx.row.id,
      ctx.row.tenant_id,
      'whatsapp',
      input.language,
      phone.normalized,
      input.messageText.trim(),
      'opened_whatsapp',
      user.id,
      now
    );

    auditLog(user.organization_id, user.id, 'rent_reminder', reminderId, 'open_whatsapp', null, {
      invoice_id: ctx.row.id,
      tenant_id: ctx.row.tenant_id,
      language: input.language,
      status: 'opened_whatsapp',
    });

    const whatsappUrl = buildWhatsAppUrl(phone.normalized, input.messageText.trim());

    return {
      success: true,
      data: {
        reminderId,
        status: 'opened_whatsapp',
        phoneNormalized: phone.normalized,
        whatsappUrl,
      },
    };
  });
}
