import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { getDatabase, closeDatabase, withTransaction, runMigrations } from '../db/database.js';
import { generateId, getCurrentDateTimeInDhaka } from '../../shared/utils.js';
import bcrypt from 'bcryptjs';

const TEST_DB_PATH = path.join(os.tmpdir(), `rentex-reminders-test-${process.pid}-${Date.now()}.db`);

function cleanupTestDb() {
  for (const suffix of ['', '-wal', '-shm']) {
    try {
      fs.unlinkSync(`${TEST_DB_PATH}${suffix}`);
    } catch {
      // ignore if absent
    }
  }
}

function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10);
}

describe('Reminder Routes', () => {
  let db: ReturnType<typeof getDatabase>;

  beforeAll(() => {
    process.env.DATABASE_PATH = TEST_DB_PATH;
    runMigrations();
    db = getDatabase();
  });

  afterAll(() => {
    closeDatabase();
    cleanupTestDb();
  });

  function createTestData() {
    const orgId = generateId();
    const userId = generateId();
    const ownerId = generateId();
    const propertyId = generateId();
    const buildingId = generateId();
    const floorId = generateId();
    const unitId = generateId();
    const tenantId = generateId();
    const agreementId = generateId();
    const now = getCurrentDateTimeInDhaka();
    const email = `test-${generateId()}@example.com`;

    withTransaction((database) => {
      database.prepare(`INSERT INTO organizations (id, name, type, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`).run(orgId, 'Test Org', 'individual_landlord', now, now);
      database.prepare(`INSERT INTO users (id, name, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`).run(userId, 'Test User', email, hashPassword('password'), now, now);
      database.prepare(`INSERT INTO property_owners (id, organization_id, name, phone, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`).run(ownerId, orgId, 'Test Owner', '+8801712345678', now, now);
      database.prepare(`INSERT INTO properties (id, organization_id, owner_id, name, property_type, address, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(propertyId, orgId, ownerId, 'Test Property', 'residential', 'Test Address', 'active', now, now);
      database.prepare(`INSERT INTO buildings (id, organization_id, property_id, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`).run(buildingId, orgId, propertyId, 'Test Building', now, now);
      database.prepare(`INSERT INTO floors (id, organization_id, building_id, floor_label, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(floorId, orgId, buildingId, 'Ground Floor', 0, now, now);
      database.prepare(`INSERT INTO rental_units (id, organization_id, floor_id, unit_number, unit_type, monthly_rent_paisa, security_deposit_paisa, occupancy_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(unitId, orgId, floorId, 'G01', 'apartment', 2500000, 5000000, 'vacant', now, now);
      database.prepare(`INSERT INTO tenants (id, organization_id, name, phone, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(tenantId, orgId, 'Test Tenant', '+8801712345678', 'active', now, now);
      database.prepare(`INSERT INTO rental_agreements (id, organization_id, unit_id, tenant_id, start_date, end_date, monthly_rent_paisa, security_deposit_paisa, rent_due_day, billing_day, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(agreementId, orgId, unitId, tenantId, '2026-01-01', null, 2500000, 5000000, 5, 1, 'active', now, now);
      database.prepare(`UPDATE rental_units SET occupancy_status = ?, updated_at = ? WHERE id = ?`).run('occupied', now, unitId);
    });

    return { orgId, userId, ownerId, propertyId, buildingId, floorId, unitId, tenantId, agreementId, now };
  }

  function checkEligibility(invoiceId: string, orgId: string) {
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
    `).get(invoiceId, orgId) as any;

    const paid = db.prepare(`
      SELECT COALESCE(SUM(amount_paisa), 0) as paid
      FROM payments
      WHERE invoice_id = ? AND status = 'posted'
    `).get(invoiceId) as any;

    const outstandingPaisa = Math.max(0, row.total_paisa - paid.paid);
    const eligibleStatuses = ['issued', 'partial', 'overdue'];
    const eligible = eligibleStatuses.includes(row.status) && outstandingPaisa > 0;

    return { eligible, outstandingPaisa, row };
  }

  it('returns eligible=true for issued invoice with outstanding balance', () => {
    const { orgId, agreementId, now } = createTestData();

    const invoiceId = generateId();
    withTransaction((database) => {
      database.prepare(`
        INSERT INTO rent_invoices (id, organization_id, agreement_id, billing_period_start, billing_period_end, issue_date, due_date, rent_amount_paisa, additional_charges_paisa, discount_paisa, total_paisa, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(invoiceId, orgId, agreementId, '2026-11-01', '2026-11-30', '2026-11-01', '2026-11-05', 2500000, 0, 0, 2500000, 'issued', now, now);
    });

    const { eligible, outstandingPaisa } = checkEligibility(invoiceId, orgId);
    expect(eligible).toBe(true);
    expect(outstandingPaisa).toBe(2500000);
  });

  it('returns eligible=false for paid invoice', () => {
    const { orgId, agreementId, tenantId, userId, now } = createTestData();

    const invoiceId = generateId();
    withTransaction((database) => {
      database.prepare(`
        INSERT INTO rent_invoices (id, organization_id, agreement_id, billing_period_start, billing_period_end, issue_date, due_date, rent_amount_paisa, additional_charges_paisa, discount_paisa, total_paisa, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(invoiceId, orgId, agreementId, '2026-11-01', '2026-11-30', '2026-11-01', '2026-11-05', 2500000, 0, 0, 2500000, 'paid', now, now);

      // Add full payment
      const paymentId = generateId();
      database.prepare(`
        INSERT INTO payments (id, organization_id, tenant_id, invoice_id, amount_paisa, payment_method, paid_at, status, recorded_by, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(paymentId, orgId, tenantId, invoiceId, 2500000, 'cash', now, 'posted', userId, now, now);
    });

    const { eligible, outstandingPaisa } = checkEligibility(invoiceId, orgId);
    expect(eligible).toBe(false);
    expect(outstandingPaisa).toBe(0);
  });

  it('returns eligible=false for void invoice', () => {
    const { orgId, agreementId, now } = createTestData();

    const invoiceId = generateId();
    withTransaction((database) => {
      database.prepare(`
        INSERT INTO rent_invoices (id, organization_id, agreement_id, billing_period_start, billing_period_end, issue_date, due_date, rent_amount_paisa, additional_charges_paisa, discount_paisa, total_paisa, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(invoiceId, orgId, agreementId, '2026-11-01', '2026-11-30', '2026-11-01', '2026-11-05', 2500000, 0, 0, 2500000, 'void', now, now);
    });

    const { eligible } = checkEligibility(invoiceId, orgId);
    expect(eligible).toBe(false);
  });

  it('returns eligible=false for draft invoice', () => {
    const { orgId, agreementId, now } = createTestData();

    const invoiceId = generateId();
    withTransaction((database) => {
      database.prepare(`
        INSERT INTO rent_invoices (id, organization_id, agreement_id, billing_period_start, billing_period_end, issue_date, due_date, rent_amount_paisa, additional_charges_paisa, discount_paisa, total_paisa, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(invoiceId, orgId, agreementId, '2026-11-01', '2026-11-30', '2026-11-01', '2026-11-05', 2500000, 0, 0, 2500000, 'draft', now, now);
    });

    const { eligible } = checkEligibility(invoiceId, orgId);
    expect(eligible).toBe(false);
  });

  it('creates reminder record with opened_whatsapp status', () => {
    const { orgId, agreementId, tenantId, userId, now } = createTestData();

    const invoiceId = generateId();
    withTransaction((database) => {
      database.prepare(`
        INSERT INTO rent_invoices (id, organization_id, agreement_id, billing_period_start, billing_period_end, issue_date, due_date, rent_amount_paisa, additional_charges_paisa, discount_paisa, total_paisa, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(invoiceId, orgId, agreementId, '2026-11-01', '2026-11-30', '2026-11-01', '2026-11-05', 2500000, 0, 0, 2500000, 'issued', now, now);
    });

    const reminderId = generateId();
    withTransaction((database) => {
      database.prepare(`
        INSERT INTO rent_reminders (id, organization_id, invoice_id, tenant_id, channel, language, phone_normalized, message_text, status, initiated_by, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(reminderId, orgId, invoiceId, tenantId, 'whatsapp', 'en', '8801712345678', 'Test message', 'opened_whatsapp', userId, now);
    });

    const reminder = db.prepare('SELECT * FROM rent_reminders WHERE id = ?').get(reminderId) as any;
    expect(reminder).toBeDefined();
    expect(reminder.status).toBe('opened_whatsapp');
    expect(reminder.channel).toBe('whatsapp');
    expect(reminder.phone_normalized).toBe('8801712345678');
    expect(reminder.language).toBe('en');
  });

  it('records reminder history with initiated_by_name', () => {
    const { orgId, agreementId, tenantId, userId, now } = createTestData();

    const invoiceId = generateId();
    withTransaction((database) => {
      database.prepare(`
        INSERT INTO rent_invoices (id, organization_id, agreement_id, billing_period_start, billing_period_end, issue_date, due_date, rent_amount_paisa, additional_charges_paisa, discount_paisa, total_paisa, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(invoiceId, orgId, agreementId, '2026-11-01', '2026-11-30', '2026-11-01', '2026-11-05', 2500000, 0, 0, 2500000, 'issued', now, now);

      const reminderId = generateId();
      database.prepare(`
        INSERT INTO rent_reminders (id, organization_id, invoice_id, tenant_id, channel, language, phone_normalized, message_text, status, initiated_by, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(reminderId, orgId, invoiceId, tenantId, 'whatsapp', 'en', '8801712345678', 'Test message', 'opened_whatsapp', userId, now);
    });

    const history = db.prepare(`
      SELECT rr.*, u.name as initiated_by_name
      FROM rent_reminders rr
      JOIN users u ON rr.initiated_by = u.id
      WHERE rr.invoice_id = ? AND rr.organization_id = ?
      ORDER BY rr.created_at DESC
    `).all(invoiceId, orgId) as Array<{ initiated_by_name: string; status: string }>;

    expect(history.length).toBe(1);
    expect(history[0].initiated_by_name).toBe('Test User');
    expect(history[0].status).toBe('opened_whatsapp');
  });
});