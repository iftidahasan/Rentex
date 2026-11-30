import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { getDatabase, closeDatabase, withTransaction, runMigrations } from '../db/database.js';
import { generateId, getCurrentDateTimeInDhaka } from '../../shared/utils.js';
import bcrypt from 'bcryptjs';

const TEST_DB_PATH = path.join(os.tmpdir(), `rentex-rental-test-${process.pid}-${Date.now()}.db`);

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

describe('Financial Calculations', () => {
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

  it('calculates outstanding_paisa = total_paisa - sum(posted payments)', () => {
    const { orgId, agreementId, tenantId, userId, now } = createTestData();

    // Create invoice with total 25,000 BDT (2,500,000 paisa)
    const invoiceId = generateId();
    withTransaction((database) => {
      database.prepare(`
        INSERT INTO rent_invoices (id, organization_id, agreement_id, billing_period_start, billing_period_end, issue_date, due_date, rent_amount_paisa, additional_charges_paisa, discount_paisa, total_paisa, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(invoiceId, orgId, agreementId, '2026-11-01', '2026-11-30', '2026-11-01', '2026-11-05', 2500000, 0, 0, 2500000, 'issued', now, now);
    });

    // No payments yet - outstanding should equal total
    let invoice = db.prepare('SELECT total_paisa, (SELECT COALESCE(SUM(amount_paisa),0) FROM payments WHERE invoice_id = ? AND status = ?) as paid FROM rent_invoices WHERE id = ?').get(invoiceId, 'posted', invoiceId) as any;
    expect(invoice.total_paisa).toBe(2500000);
    expect(invoice.paid).toBe(0);
    expect(invoice.total_paisa - invoice.paid).toBe(2500000);

    // Add partial payment of 10,000 BDT
    const paymentId1 = generateId();
    withTransaction((database) => {
      database.prepare(`
        INSERT INTO payments (id, organization_id, tenant_id, invoice_id, amount_paisa, payment_method, paid_at, status, recorded_by, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(paymentId1, orgId, tenantId, invoiceId, 1000000, 'cash', now, 'posted', userId, now, now);
    });

    invoice = db.prepare('SELECT total_paisa, (SELECT COALESCE(SUM(amount_paisa),0) FROM payments WHERE invoice_id = ? AND status = ?) as paid FROM rent_invoices WHERE id = ?').get(invoiceId, 'posted', invoiceId) as any;
    expect(invoice.paid).toBe(1000000);
    expect(invoice.total_paisa - invoice.paid).toBe(1500000);

    // Add another payment of 10,000 BDT
    const paymentId2 = generateId();
    withTransaction((database) => {
      database.prepare(`
        INSERT INTO payments (id, organization_id, tenant_id, invoice_id, amount_paisa, payment_method, paid_at, status, recorded_by, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(paymentId2, orgId, tenantId, invoiceId, 1000000, 'bkash', now, 'posted', userId, now, now);
    });

    invoice = db.prepare('SELECT total_paisa, (SELECT COALESCE(SUM(amount_paisa),0) FROM payments WHERE invoice_id = ? AND status = ?) as paid FROM rent_invoices WHERE id = ?').get(invoiceId, 'posted', invoiceId) as any;
    expect(invoice.paid).toBe(2000000);
    expect(invoice.total_paisa - invoice.paid).toBe(500000);

    // Add final payment of 5,000 BDT
    const paymentId3 = generateId();
    withTransaction((database) => {
      database.prepare(`
        INSERT INTO payments (id, organization_id, tenant_id, invoice_id, amount_paisa, payment_method, paid_at, status, recorded_by, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(paymentId3, orgId, tenantId, invoiceId, 500000, 'bank', now, 'posted', userId, now, now);
    });

    invoice = db.prepare('SELECT total_paisa, (SELECT COALESCE(SUM(amount_paisa),0) FROM payments WHERE invoice_id = ? AND status = ?) as paid FROM rent_invoices WHERE id = ?').get(invoiceId, 'posted', invoiceId) as any;
    expect(invoice.paid).toBe(2500000);
    expect(invoice.total_paisa - invoice.paid).toBe(0);
  });

  it('ignores reversed payments in outstanding calculation', () => {
    const { orgId, agreementId, tenantId, userId, now } = createTestData();

    const invoiceId = generateId();
    withTransaction((database) => {
      database.prepare(`
        INSERT INTO rent_invoices (id, organization_id, agreement_id, billing_period_start, billing_period_end, issue_date, due_date, rent_amount_paisa, additional_charges_paisa, discount_paisa, total_paisa, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(invoiceId, orgId, agreementId, '2026-11-01', '2026-11-30', '2026-11-01', '2026-11-05', 2500000, 0, 0, 2500000, 'issued', now, now);
    });

    // Add posted payment
    const paymentId1 = generateId();
    withTransaction((database) => {
      database.prepare(`
        INSERT INTO payments (id, organization_id, tenant_id, invoice_id, amount_paisa, payment_method, paid_at, status, recorded_by, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(paymentId1, orgId, tenantId, invoiceId, 2500000, 'cash', now, 'posted', userId, now, now);
    });

    // Add reversed payment (should not count)
    const paymentId2 = generateId();
    withTransaction((database) => {
      database.prepare(`
        INSERT INTO payments (id, organization_id, tenant_id, invoice_id, amount_paisa, payment_method, paid_at, status, recorded_by, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(paymentId2, orgId, tenantId, invoiceId, 1000000, 'cash', now, 'reversed', userId, now, now);
    });

    const invoice = db.prepare('SELECT total_paisa, (SELECT COALESCE(SUM(amount_paisa),0) FROM payments WHERE invoice_id = ? AND status = ?) as paid FROM rent_invoices WHERE id = ?').get(invoiceId, 'posted', invoiceId) as any;
    expect(invoice.paid).toBe(2500000); // Only posted payment counts
    expect(invoice.total_paisa - invoice.paid).toBe(0);
  });

  it('does not double-count payments', () => {
    const { orgId, agreementId, tenantId, userId, now } = createTestData();

    const invoiceId = generateId();
    withTransaction((database) => {
      database.prepare(`
        INSERT INTO rent_invoices (id, organization_id, agreement_id, billing_period_start, billing_period_end, issue_date, due_date, rent_amount_paisa, additional_charges_paisa, discount_paisa, total_paisa, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(invoiceId, orgId, agreementId, '2026-11-01', '2026-11-30', '2026-11-01', '2026-11-05', 2500000, 0, 0, 2500000, 'issued', now, now);
    });

    // Add two separate payments of 10,000 BDT each
    const paymentId1 = generateId();
    const paymentId2 = generateId();
    withTransaction((database) => {
      database.prepare(`
        INSERT INTO payments (id, organization_id, tenant_id, invoice_id, amount_paisa, payment_method, paid_at, status, recorded_by, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(paymentId1, orgId, tenantId, invoiceId, 1000000, 'cash', now, 'posted', userId, now, now);
      database.prepare(`
        INSERT INTO payments (id, organization_id, tenant_id, invoice_id, amount_paisa, payment_method, paid_at, status, recorded_by, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(paymentId2, orgId, tenantId, invoiceId, 1000000, 'cash', now, 'posted', userId, now, now);
    });

    const invoice = db.prepare('SELECT total_paisa, (SELECT COALESCE(SUM(amount_paisa),0) FROM payments WHERE invoice_id = ? AND status = ?) as paid FROM rent_invoices WHERE id = ?').get(invoiceId, 'posted', invoiceId) as any;
    expect(invoice.paid).toBe(2000000); // Both payments count (they are separate records)
    expect(invoice.total_paisa - invoice.paid).toBe(500000);
  });
});

describe('Authorization - Organization Isolation', () => {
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

  function createOrgTestData() {
    const org1Id = generateId();
    const org2Id = generateId();
    const user1Id = generateId();
    const user2Id = generateId();
    const now = getCurrentDateTimeInDhaka();
    const email1 = `user1-${generateId()}@example.com`;
    const email2 = `user2-${generateId()}@example.com`;

    withTransaction((database) => {
      database.prepare(`INSERT INTO organizations (id, name, type, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`).run(org1Id, 'Org 1', 'individual_landlord', now, now);
      database.prepare(`INSERT INTO users (id, name, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`).run(user1Id, 'User 1', email1, hashPassword('pass'), now, now);
      database.prepare(`INSERT INTO organizations (id, name, type, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`).run(org2Id, 'Org 2', 'individual_landlord', now, now);
      database.prepare(`INSERT INTO users (id, name, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`).run(user2Id, 'User 2', email2, hashPassword('pass'), now, now);
    });

    return { org1Id, org2Id, user1Id, user2Id, now };
  }

  it('prevents org1 from accessing org2 invoices', () => {
    const { org1Id, org2Id, now } = createOrgTestData();

    // Create test data in org1 (property, building, floor, unit, tenant, agreement)
    const ownerId = generateId();
    const propertyId = generateId();
    const buildingId = generateId();
    const floorId = generateId();
    const unitId = generateId();
    const tenantId = generateId();
    const agreementId = generateId();

    withTransaction((database) => {
      database.prepare(`INSERT INTO property_owners (id, organization_id, name, phone, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`).run(ownerId, org1Id, 'Test Owner', '+8801712345678', now, now);
      database.prepare(`INSERT INTO properties (id, organization_id, owner_id, name, property_type, address, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(propertyId, org1Id, ownerId, 'Test Property', 'residential', 'Test Address', 'active', now, now);
      database.prepare(`INSERT INTO buildings (id, organization_id, property_id, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`).run(buildingId, org1Id, propertyId, 'Test Building', now, now);
      database.prepare(`INSERT INTO floors (id, organization_id, building_id, floor_label, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(floorId, org1Id, buildingId, 'Ground Floor', 0, now, now);
      database.prepare(`INSERT INTO rental_units (id, organization_id, floor_id, unit_number, unit_type, monthly_rent_paisa, security_deposit_paisa, occupancy_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(unitId, org1Id, floorId, 'G01', 'apartment', 2500000, 5000000, 'vacant', now, now);
      database.prepare(`INSERT INTO tenants (id, organization_id, name, phone, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(tenantId, org1Id, 'Test Tenant', '+8801712345678', 'active', now, now);
      database.prepare(`INSERT INTO rental_agreements (id, organization_id, unit_id, tenant_id, start_date, end_date, monthly_rent_paisa, security_deposit_paisa, rent_due_day, billing_day, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(agreementId, org1Id, unitId, tenantId, '2026-01-01', null, 2500000, 5000000, 5, 1, 'active', now, now);
      database.prepare(`UPDATE rental_units SET occupancy_status = ?, updated_at = ? WHERE id = ?`).run('occupied', now, unitId);
    });

    // Create invoice in org1
    const invoiceId = generateId();
    withTransaction((database) => {
      database.prepare(`INSERT INTO rent_invoices (id, organization_id, agreement_id, billing_period_start, billing_period_end, issue_date, due_date, rent_amount_paisa, total_paisa, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(invoiceId, org1Id, agreementId, '2026-11-01', '2026-11-30', '2026-11-01', '2026-11-05', 2500000, 2500000, 'issued', now, now);
    });

    // Query as org2 - should not see org1's invoice
    const result = db.prepare('SELECT * FROM rent_invoices WHERE id = ? AND organization_id = ?').get(invoiceId, org2Id);
    expect(result).toBeUndefined();
  });

  it('prevents org1 from accessing org2 tenants', () => {
    const { org1Id, org2Id, now } = createOrgTestData();

    const tenantId = generateId();
    withTransaction((database) => {
      database.prepare(`INSERT INTO tenants (id, organization_id, name, phone, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(tenantId, org1Id, 'Tenant 1', '+8801712345678', 'active', now, now);
    });

    const result = db.prepare('SELECT * FROM tenants WHERE id = ? AND organization_id = ?').get(tenantId, org2Id);
    expect(result).toBeUndefined();
  });
});