import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { closeDatabase, runMigrations } from '../db/database.js';
import { createApp, resolveCookieSecret } from '../index.js';

const TEST_DB_PATH = path.join(os.tmpdir(), `rentex-api-test-${process.pid}-${Date.now()}.db`);

function extractSessionCookie(setCookieHeader: string | string[] | undefined): string {
  const cookies = Array.isArray(setCookieHeader) ? setCookieHeader : setCookieHeader ? [setCookieHeader] : [];
  for (const cookie of cookies) {
    const match = cookie.match(/session=([^;]+)/);
    if (match) return `session=${match[1]}`;
  }
  throw new Error('Session cookie missing from response');
}

describe('HTTP API End-to-End Integration', () => {
  let app: FastifyInstance;
  let org1Cookie = '';
  let org2Cookie = '';

  beforeAll(async () => {
    process.env.DATABASE_PATH = TEST_DB_PATH;
    runMigrations();
    app = await createApp();

    const reg1 = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        name: 'Landlord One',
        email: 'landlord1@example.com',
        phone: '01712345678',
        password: 'password123',
        organizationName: 'Dhaka Holdings',
        organizationType: 'individual_landlord',
      },
    });
    expect(reg1.statusCode).toBe(200);
    org1Cookie = extractSessionCookie(reg1.headers['set-cookie']);

    const reg2 = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        name: 'Landlord Two',
        email: 'landlord2@example.com',
        phone: '01812345678',
        password: 'password123',
        organizationName: 'Chattogram Estates',
        organizationType: 'property_management_company',
      },
    });
    expect(reg2.statusCode).toBe(200);
    org2Cookie = extractSessionCookie(reg2.headers['set-cookie']);
  });

  afterAll(async () => {
    await app.close();
    closeDatabase();
    for (const suffix of ['', '-wal', '-shm']) {
      try {
        fs.unlinkSync(`${TEST_DB_PATH}${suffix}`);
      } catch {
        // ignore
      }
    }
  });

  it('requires authentication for protected routes and preserves org isolation', async () => {
    const unauth = await app.inject({ method: 'GET', url: '/api/properties' });
    expect(unauth.statusCode).toBe(401);

    // Org 1 creates property -> building (with aggregated counts) -> floor -> unit -> tenant -> agreement -> invoice
    const ownersRes = await app.inject({
      method: 'GET',
      url: '/api/owners',
      headers: { cookie: org1Cookie },
    });
    expect(ownersRes.statusCode).toBe(200);
    const ownerId = ownersRes.json().data.owners[0].id as string;

    const propRes = await app.inject({
      method: 'POST',
      url: '/api/properties',
      headers: { cookie: org1Cookie },
      payload: {
        ownerId,
        name: 'Banani Heights',
        propertyType: 'residential',
        address: 'Road 11, Banani, Dhaka',
      },
    });
    expect(propRes.statusCode).toBe(200);
    const propertyId = propRes.json().data.propertyId as string;

    const bldgRes = await app.inject({
      method: 'POST',
      url: '/api/buildings',
      headers: { cookie: org1Cookie },
      payload: { propertyId, name: 'Tower A' },
    });
    expect(bldgRes.statusCode).toBe(200);
    const buildingId = bldgRes.json().data.buildingId as string;

    const floorRes = await app.inject({
      method: 'POST',
      url: '/api/floors',
      headers: { cookie: org1Cookie },
      payload: { buildingId, floorLabel: '1st Floor', sortOrder: 1 },
    });
    expect(floorRes.statusCode).toBe(200);
    const floorId = floorRes.json().data.floorId as string;

    const unitRes = await app.inject({
      method: 'POST',
      url: '/api/units',
      headers: { cookie: org1Cookie },
      payload: {
        floorId,
        unitNumber: 'A1',
        unitType: 'apartment',
        monthlyRentPaisa: 1500000,
        securityDepositPaisa: 3000000,
      },
    });
    expect(unitRes.statusCode).toBe(200);
    const unitId = unitRes.json().data.unitId as string;

    // Verify building list exposes floor/unit/occupied counts
    const bldgListRes = await app.inject({
      method: 'GET',
      url: `/api/buildings?propertyId=${propertyId}`,
      headers: { cookie: org1Cookie },
    });
    expect(bldgListRes.statusCode).toBe(200);
    expect(bldgListRes.json().data.buildings[0]).toMatchObject({
      floor_count: 1,
      unit_count: 1,
      occupied_units: 0,
    });

    const tenantRes = await app.inject({
      method: 'POST',
      url: '/api/tenants',
      headers: { cookie: org1Cookie },
      payload: { name: 'Karim Uddin', phone: '01798765432' },
    });
    expect(tenantRes.statusCode).toBe(200);
    const tenantId = tenantRes.json().data.tenantId as string;

    const agRes = await app.inject({
      method: 'POST',
      url: '/api/agreements',
      headers: { cookie: org1Cookie },
      payload: {
        unitId,
        tenantId,
        startDate: '2026-11-01',
        monthlyRentPaisa: 1500000,
        securityDepositPaisa: 3000000,
        rentDueDay: 5,
        billingDay: 1,
      },
    });
    expect(agRes.statusCode).toBe(200);
    const agreementId = agRes.json().data.agreementId as string;

    const invGenRes = await app.inject({
      method: 'POST',
      url: '/api/invoices/generate',
      headers: { cookie: org1Cookie },
      payload: {
        billingPeriodStart: '2026-11-01',
        billingPeriodEnd: '2026-11-30',
        agreementIds: [agreementId],
      },
    });
    expect(invGenRes.statusCode).toBe(200);
    const invoiceId = invGenRes.json().data.created[0] as string;
    expect(invoiceId).toBeTruthy();

    // Org 2 must NOT see Org 1's property, invoice, or reminder context
    const org2Prop = await app.inject({
      method: 'GET',
      url: `/api/properties/${propertyId}`,
      headers: { cookie: org2Cookie },
    });
    expect(org2Prop.statusCode).toBe(404);

    const org2Reminder = await app.inject({
      method: 'GET',
      url: `/api/invoices/${invoiceId}/reminder-context`,
      headers: { cookie: org2Cookie },
    });
    expect(org2Reminder.statusCode).toBe(404);

    // Partial payment (10,000 BDT = 1,000,000 paisa) with idempotency retry protection
    const idemKey = 'idem-pay-001';
    const pay1 = await app.inject({
      method: 'POST',
      url: '/api/payments',
      headers: { cookie: org1Cookie, 'idempotency-key': idemKey },
      payload: {
        tenantId,
        invoiceId,
        amountPaisa: 1000000,
        paymentMethod: 'bkash',
        paidAt: '2026-11-04',
      },
    });
    expect(pay1.statusCode).toBe(200);
    expect(pay1.json().data.invoiceStatus).toBe('partial');

    // Retry with same idempotency key does NOT double-post
    const pay1Retry = await app.inject({
      method: 'POST',
      url: '/api/payments',
      headers: { cookie: org1Cookie, 'idempotency-key': idemKey },
      payload: {
        tenantId,
        invoiceId,
        amountPaisa: 1000000,
        paymentMethod: 'bkash',
        paidAt: '2026-11-04',
      },
    });
    expect(pay1Retry.statusCode).toBe(200);
    expect(pay1Retry.json().data.deduplicated).toBe(true);

    // Reminder context reflects exact 5,000 BDT (500,000 paisa) outstanding
    const remCtx = await app.inject({
      method: 'GET',
      url: `/api/invoices/${invoiceId}/reminder-context`,
      headers: { cookie: org1Cookie },
    });
    expect(remCtx.statusCode).toBe(200);
    expect(remCtx.json().data.invoice.outstandingPaisa).toBe(500000);
    expect(remCtx.json().data.phone.normalized).toBe('8801798765432');
    expect(remCtx.json().data.sms.enabled).toBe(false);

    // Send WhatsApp reminder -> records opened_whatsapp (never sent/delivered)
    const remSend = await app.inject({
      method: 'POST',
      url: `/api/invoices/${invoiceId}/reminders/whatsapp`,
      headers: { cookie: org1Cookie },
      payload: {
        language: 'bn',
        messageText: remCtx.json().data.templates.bn,
      },
    });
    expect(remSend.statusCode).toBe(200);
    expect(remSend.json().data.status).toBe('opened_whatsapp');
    expect(remSend.json().data.whatsappUrl).toContain('https://wa.me/8801798765432?text=');

    // Final payment (5,000 BDT) -> marks invoice paid and disables reminder eligibility
    const pay2 = await app.inject({
      method: 'POST',
      url: '/api/payments',
      headers: { cookie: org1Cookie },
      payload: {
        tenantId,
        invoiceId,
        amountPaisa: 500000,
        paymentMethod: 'cash',
        paidAt: '2026-11-05',
      },
    });
    expect(pay2.statusCode).toBe(200);
    expect(pay2.json().data.invoiceStatus).toBe('paid');

    const remAfterPaid = await app.inject({
      method: 'POST',
      url: `/api/invoices/${invoiceId}/reminders/whatsapp`,
      headers: { cookie: org1Cookie },
      payload: { language: 'en', messageText: 'Please pay' },
    });
    expect(remAfterPaid.statusCode).toBe(400);

    // WF-1 regression: December 2026 invoice generated on Dec 1 (endDate=2026-12-01)
    // must still appear in Dashboard & all reports (period overlaps [startDate, endDate])
    const decGen = await app.inject({
      method: 'POST',
      url: '/api/invoices/generate',
      headers: { cookie: org1Cookie },
      payload: {
        billingPeriodStart: '2026-12-01',
        billingPeriodEnd: '2026-12-31',
        agreementIds: [agreementId],
      },
    });
    expect(decGen.statusCode).toBe(200);
    expect(decGen.json().data.created.length).toBe(1);

    const dashDec1 = await app.inject({
      method: 'GET',
      url: '/api/dashboard/metrics?startDate=2026-11-01&endDate=2026-12-01',
      headers: { cookie: org1Cookie },
    });
    expect(dashDec1.statusCode).toBe(200);
    expect(dashDec1.json().data.metrics.rentBilled).toBe(3000000);

    const propDec1 = await app.inject({
      method: 'GET',
      url: '/api/reports/property?startDate=2026-11-01&endDate=2026-12-01',
      headers: { cookie: org1Cookie },
    });
    expect(propDec1.statusCode).toBe(200);
    expect(propDec1.json().data.totals.rentBilled).toBe(3000000);

    const tenantDec1 = await app.inject({
      method: 'GET',
      url: '/api/reports/tenant?startDate=2026-11-01&endDate=2026-12-01',
      headers: { cookie: org1Cookie },
    });
    expect(tenantDec1.statusCode).toBe(200);
    expect(tenantDec1.json().data.totals.rentBilled).toBe(3000000);

    const ownerDec1 = await app.inject({
      method: 'GET',
      url: `/api/reports/owner-statement?ownerId=${ownerId}&startDate=2026-11-01&endDate=2026-12-01`,
      headers: { cookie: org1Cookie },
    });
    expect(ownerDec1.statusCode).toBe(200);
    expect(ownerDec1.json().data.summary.rentBilled).toBe(3000000);

    // Out-of-range period (Oct 2026) excludes Nov & Dec invoices
    const dashOct = await app.inject({
      method: 'GET',
      url: '/api/dashboard/metrics?startDate=2026-10-01&endDate=2026-10-31',
      headers: { cookie: org1Cookie },
    });
    expect(dashOct.statusCode).toBe(200);
    expect(dashOct.json().data.metrics.rentBilled).toBe(0);
  });

  it('requires COOKIE_SECRET in production and keeps fallback in non-production', () => {
    const prevEnv = process.env.NODE_ENV;
    const prevSecret = process.env.COOKIE_SECRET;
    try {
      process.env.NODE_ENV = 'production';
      delete process.env.COOKIE_SECRET;
      expect(() => resolveCookieSecret()).toThrow(/COOKIE_SECRET/);

      process.env.COOKIE_SECRET = 'prod-secret-value';
      expect(resolveCookieSecret()).toBe('prod-secret-value');

      process.env.NODE_ENV = 'development';
      delete process.env.COOKIE_SECRET;
      expect(resolveCookieSecret()).toBe('rentex-cookie-secret-change-in-production');
    } finally {
      process.env.NODE_ENV = prevEnv;
      if (prevSecret === undefined) {
        delete process.env.COOKIE_SECRET;
      } else {
        process.env.COOKIE_SECRET = prevSecret;
      }
    }
  });
});
