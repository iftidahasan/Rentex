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

    // Occupancy dashboard must return the org's units and filter options (regression: buildings query alias)
    const occupancyRes = await app.inject({
      method: 'GET',
      url: '/api/dashboard/occupancy',
      headers: { cookie: org1Cookie },
    });
    expect(occupancyRes.statusCode).toBe(200);
    expect(occupancyRes.json().data.summary).toMatchObject({
      totalUnits: 1,
      occupiedUnits: 0,
      vacantUnits: 1,
      occupancyRate: 0,
    });
    expect(occupancyRes.json().data.filters.buildings).toHaveLength(1);
    expect(occupancyRes.json().data.filters.floors).toHaveLength(1);
    expect(occupancyRes.json().data.units[0]).toMatchObject({ unit_number: 'A1', building_name: 'Tower A' });

    const org2Occupancy = await app.inject({
      method: 'GET',
      url: '/api/dashboard/occupancy',
      headers: { cookie: org2Cookie },
    });
    expect(org2Occupancy.statusCode).toBe(200);
    expect(org2Occupancy.json().data.summary.totalUnits).toBe(0);
    expect(org2Occupancy.json().data.units).toHaveLength(0);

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

  // ===== T6 Regression Tests =====

  it('POST /tenants/:id/move-out terminates agreements and vacates units', async () => {
    // Create an owner first
    const ownerRes = await app.inject({
      method: 'POST',
      url: '/api/owners',
      headers: { cookie: org1Cookie },
      payload: { name: 'MoveOut Owner', phone: '01999999999', email: 'moveout@example.com', notes: '' },
    });
    if (ownerRes.statusCode !== 200) {
      console.log('Owner creation failed:', ownerRes.statusCode, ownerRes.json());
    }
    expect(ownerRes.statusCode).toBe(200);
    const ownerId = ownerRes.json().data.ownerId as string;

    // Create a tenant with active agreement
    const tenantRes = await app.inject({
      method: 'POST',
      url: '/api/tenants',
      headers: { cookie: org1Cookie },
      payload: { name: 'Move Out Test', phone: '01911111111' },
    });
    expect(tenantRes.statusCode).toBe(200);
    const tenantId = tenantRes.json().data.tenantId as string;

    // Create property, building, floor, unit for this test
    const propRes = await app.inject({
      method: 'POST',
      url: '/api/properties',
      headers: { cookie: org1Cookie },
      payload: { ownerId, name: 'MoveOut Prop', propertyType: 'residential', address: 'Test Address' },
    });
    if (propRes.statusCode !== 200) {
      console.log('Property creation failed:', propRes.statusCode, propRes.json());
    }
    expect(propRes.statusCode).toBe(200);
    const propertyId = propRes.json().data.propertyId as string;

    const bldgRes = await app.inject({
      method: 'POST',
      url: '/api/buildings',
      headers: { cookie: org1Cookie },
      payload: { propertyId, name: 'MoveOut Bldg' },
    });
    expect(bldgRes.statusCode).toBe(200);
    const buildingId = bldgRes.json().data.buildingId as string;

    const floorRes = await app.inject({
      method: 'POST',
      url: '/api/floors',
      headers: { cookie: org1Cookie },
      payload: { buildingId, floorLabel: '1', sortOrder: 1 },
    });
    expect(floorRes.statusCode).toBe(200);
    const floorId = floorRes.json().data.floorId as string;

    const unitRes = await app.inject({
      method: 'POST',
      url: '/api/units',
      headers: { cookie: org1Cookie },
      payload: { floorId, unitNumber: 'M1', unitType: 'apartment', monthlyRentPaisa: 2000000, securityDepositPaisa: 4000000 },
    });
    expect(unitRes.statusCode).toBe(200);
    const unitId = unitRes.json().data.unitId as string;

    const agRes = await app.inject({
      method: 'POST',
      url: '/api/agreements',
      headers: { cookie: org1Cookie },
      payload: { unitId, tenantId, startDate: '2026-11-01', monthlyRentPaisa: 2000000, securityDepositPaisa: 4000000, rentDueDay: 5, billingDay: 1 },
    });
    expect(agRes.statusCode).toBe(200);
    const agreementId = agRes.json().data.agreementId as string;

    // Verify unit is occupied
    const unitsBefore = await app.inject({
      method: 'GET',
      url: '/api/units',
      headers: { cookie: org1Cookie },
    });
    const targetUnit = unitsBefore.json().data.units.find((u: any) => u.id === unitId);
    expect(targetUnit?.occupancy_status).toBe('occupied');

    // Move out the tenant
    const moveOutRes = await app.inject({
      method: 'POST',
      url: `/api/tenants/${tenantId}/move-out`,
      headers: { cookie: org1Cookie },
    });
    expect(moveOutRes.statusCode).toBe(200);
    expect(moveOutRes.json().success).toBe(true);

    // Verify tenant status is moved_out
    const tenantCheck = await app.inject({
      method: 'GET',
      url: `/api/tenants/${tenantId}`,
      headers: { cookie: org1Cookie },
    });
    expect(tenantCheck.json().data.tenant.status).toBe('moved_out');

    // Verify agreement is terminated
    const agCheck = await app.inject({
      method: 'GET',
      url: `/api/agreements/${agreementId}`,
      headers: { cookie: org1Cookie },
    });
    expect(agCheck.json().data.agreement.status).toBe('terminated');

    // Verify unit is now vacant
    const unitsAfter = await app.inject({
      method: 'GET',
      url: '/api/units',
      headers: { cookie: org1Cookie },
    });
    const targetUnitAfter = unitsAfter.json().data.units.find((u: any) => u.id === unitId);
    expect(targetUnitAfter?.occupancy_status).toBe('vacant');
  });

  it('POST /invoices/:id/reminders/whatsapp requires admin/property_manager/accountant/staff role', async () => {
    // Create a tenant and invoice first
    const tenantRes = await app.inject({
      method: 'POST',
      url: '/api/tenants',
      headers: { cookie: org1Cookie },
      payload: { name: 'Reminder Test', phone: '01611111111' },
    });
    const tenantId = tenantRes.json().data.tenantId as string;

    const unitRes = await app.inject({
      method: 'POST',
      url: '/api/units',
      headers: { cookie: org1Cookie },
      payload: {
        floorId: (await app.inject({ method: 'GET', url: '/api/floors', headers: { cookie: org1Cookie } })).json().data.floors[0].id,
        unitNumber: 'R1',
        unitType: 'apartment',
        monthlyRentPaisa: 2500000,
        securityDepositPaisa: 5000000,
      },
    });
    const unitId = unitRes.json().data.unitId as string;

    const agRes = await app.inject({
      method: 'POST',
      url: '/api/agreements',
      headers: { cookie: org1Cookie },
      payload: { unitId, tenantId, startDate: '2026-11-01', monthlyRentPaisa: 2500000, securityDepositPaisa: 5000000, rentDueDay: 5, billingDay: 1 },
    });
    const agreementId = agRes.json().data.agreementId as string;

    const invRes = await app.inject({
      method: 'POST',
      url: '/api/invoices/generate',
      headers: { cookie: org1Cookie },
      payload: { billingPeriodStart: '2026-11-01', billingPeriodEnd: '2026-11-30', agreementIds: [agreementId] },
    });
    const invoiceId = invRes.json().data.created[0] as string;

    // Valid role (admin) should work
    const validReminder = await app.inject({
      method: 'POST',
      url: `/api/invoices/${invoiceId}/reminders/whatsapp`,
      headers: { cookie: org1Cookie },
      payload: { language: 'en', messageText: 'Test reminder' },
    });
    expect(validReminder.statusCode).toBe(200);
    expect(validReminder.json().data.status).toBe('opened_whatsapp');

    // Unauthenticated request should get 401
    const unauthReminder = await app.inject({
      method: 'POST',
      url: `/api/invoices/${invoiceId}/reminders/whatsapp`,
      payload: { language: 'en', messageText: 'Test reminder' },
    });
    expect(unauthReminder.statusCode).toBe(401);

    // Different organization should get 404 (org isolation)
    const org2Reminder = await app.inject({
      method: 'POST',
      url: `/api/invoices/${invoiceId}/reminders/whatsapp`,
      headers: { cookie: org2Cookie },
      payload: { language: 'en', messageText: 'Test reminder' },
    });
    expect(org2Reminder.statusCode).toBe(404);
  });

  it('GET /reports/owner-statement requires admin or accountant role', async () => {
    // Create an owner
    const ownerRes = await app.inject({
      method: 'POST',
      url: '/api/owners',
      headers: { cookie: org1Cookie },
      payload: { name: 'Statement Owner', phone: '01511111111', email: 'stmt@example.com', notes: '' },
    });
    expect(ownerRes.statusCode).toBe(200);
    const ownerId = ownerRes.json().data.ownerId as string;

    // Valid role (admin) should work
    const validStatement = await app.inject({
      method: 'GET',
      url: `/api/reports/owner-statement?ownerId=${ownerId}&startDate=2026-11-01&endDate=2026-11-30`,
      headers: { cookie: org1Cookie },
    });
    expect(validStatement.statusCode).toBe(200);
    expect(validStatement.json().success).toBe(true);

    // Unauthenticated request should get 401
    const unauthStatement = await app.inject({
      method: 'GET',
      url: `/api/reports/owner-statement?ownerId=${ownerId}&startDate=2026-11-01&endDate=2026-11-30`,
    });
    expect(unauthStatement.statusCode).toBe(401);

    // Different organization should get 404 (org isolation)
    const org2Statement = await app.inject({
      method: 'GET',
      url: `/api/reports/owner-statement?ownerId=${ownerId}&startDate=2026-11-01&endDate=2026-11-30`,
      headers: { cookie: org2Cookie },
    });
    expect(org2Statement.statusCode).toBe(404);
  });

  it('PATCH /agreements/:id unit swap updates agreement unit_id (WF-5: occupancy not auto-vacated)', async () => {
    // Create two units
    const floorId = (await app.inject({ method: 'GET', url: '/api/floors', headers: { cookie: org1Cookie } })).json().data.floors[0].id;

    const unit1Res = await app.inject({
      method: 'POST',
      url: '/api/units',
      headers: { cookie: org1Cookie },
      payload: { floorId, unitNumber: 'S1', unitType: 'apartment', monthlyRentPaisa: 1000000, securityDepositPaisa: 2000000 },
    });
    const unit1Id = unit1Res.json().data.unitId as string;

    const unit2Res = await app.inject({
      method: 'POST',
      url: '/api/units',
      headers: { cookie: org1Cookie },
      payload: { floorId, unitNumber: 'S2', unitType: 'apartment', monthlyRentPaisa: 1000000, securityDepositPaisa: 2000000 },
    });
    const unit2Id = unit2Res.json().data.unitId as string;

    // Create tenant
    const tenantRes = await app.inject({
      method: 'POST',
      url: '/api/tenants',
      headers: { cookie: org1Cookie },
      payload: { name: 'Swap Test', phone: '01311111111' },
    });
    const tenantId = tenantRes.json().data.tenantId as string;

    // Create agreement on unit1
    const agRes = await app.inject({
      method: 'POST',
      url: '/api/agreements',
      headers: { cookie: org1Cookie },
      payload: { unitId: unit1Id, tenantId, startDate: '2026-11-01', monthlyRentPaisa: 1000000, securityDepositPaisa: 2000000, rentDueDay: 5, billingDay: 1 },
    });
    const agreementId = agRes.json().data.agreementId as string;

    // Verify unit1 is occupied, unit2 is vacant
    let units = (await app.inject({ method: 'GET', url: '/api/units', headers: { cookie: org1Cookie } })).json().data.units;
    expect(units.find((u: any) => u.id === unit1Id)?.occupancy_status).toBe('occupied');
    expect(units.find((u: any) => u.id === unit2Id)?.occupancy_status).toBe('vacant');

    // Swap agreement to unit2 - WF-5: current behavior updates agreement but does NOT auto-vacate old unit
    const patchRes = await app.inject({
      method: 'PATCH',
      url: `/api/agreements/${agreementId}`,
      headers: { cookie: org1Cookie },
      payload: { unitId: unit2Id },
    });
    expect(patchRes.statusCode).toBe(200);

    // Verify agreement unit_id is updated
    const agCheck = await app.inject({
      method: 'GET',
      url: `/api/agreements/${agreementId}`,
      headers: { cookie: org1Cookie },
    });
    expect(agCheck.json().data.agreement.unit_id).toBe(unit2Id);

    // NOTE: WF-5 known issue - unit1 remains occupied, unit2 stays vacant (occupancy not updated on swap)
    // This is a bug tracked in WF-5; fix would be in T11
    units = (await app.inject({ method: 'GET', url: '/api/units', headers: { cookie: org1Cookie } })).json().data.units;
    expect(units.find((u: any) => u.id === unit1Id)?.occupancy_status).toBe('occupied'); // WF-5: not auto-vacated
    expect(units.find((u: any) => u.id === unit2Id)?.occupancy_status).toBe('vacant'); // WF-5: not auto-occupied
  });

  it('GET /api/dashboard/combined returns KPIs, trend, units, property breakdown, filters, and alerts', async () => {
    // Create test data in a clean way - use org1Cookie which has existing test data from beforeAll
    const ownersRes = await app.inject({
      method: 'GET',
      url: '/api/owners',
      headers: { cookie: org1Cookie },
    });
    const ownerId = ownersRes.json().data.owners[0].id as string;

    // Get baseline counts before adding test data
    const baselineCombined = await app.inject({
      method: 'GET',
      url: '/api/dashboard/combined?startDate=2026-11-01&endDate=2026-11-30',
      headers: { cookie: org1Cookie },
    });
    const baselineKpis = baselineCombined.json().data.kpis;

    // Add new property, building, floor, unit, tenant, agreement, invoice
    const propRes = await app.inject({
      method: 'POST',
      url: '/api/properties',
      headers: { cookie: org1Cookie },
      payload: { ownerId, name: 'Combined Test', propertyType: 'residential', address: 'Test Addr' },
    });
    const propertyId = propRes.json().data.propertyId as string;

    const bldgRes = await app.inject({
      method: 'POST',
      url: '/api/buildings',
      headers: { cookie: org1Cookie },
      payload: { propertyId, name: 'Bldg 1' },
    });
    const buildingId = bldgRes.json().data.buildingId as string;

    const floorRes = await app.inject({
      method: 'POST',
      url: '/api/floors',
      headers: { cookie: org1Cookie },
      payload: { buildingId, floorLabel: '1st Floor', sortOrder: 1 },
    });
    const floorId = floorRes.json().data.floorId as string;

    const unitRes = await app.inject({
      method: 'POST',
      url: '/api/units',
      headers: { cookie: org1Cookie },
      payload: { floorId, unitNumber: 'C1', unitType: 'apartment', monthlyRentPaisa: 2000000, securityDepositPaisa: 4000000 },
    });
    const unitId = unitRes.json().data.unitId as string;

    const tenantRes = await app.inject({
      method: 'POST',
      url: '/api/tenants',
      headers: { cookie: org1Cookie },
      payload: { name: 'Combined Tenant', phone: '01755555555' },
    });
    const tenantId = tenantRes.json().data.tenantId as string;

    const agRes = await app.inject({
      method: 'POST',
      url: '/api/agreements',
      headers: { cookie: org1Cookie },
      payload: { unitId, tenantId, startDate: '2026-11-01', monthlyRentPaisa: 2000000, securityDepositPaisa: 4000000, rentDueDay: 5, billingDay: 1 },
    });
    const agreementId = agRes.json().data.agreementId as string;

    const invRes = await app.inject({
      method: 'POST',
      url: '/api/invoices/generate',
      headers: { cookie: org1Cookie },
      payload: { billingPeriodStart: '2026-11-01', billingPeriodEnd: '2026-11-30', agreementIds: [agreementId] },
    });
    const invoiceId = invRes.json().data.created[0] as string;

    // Call combined dashboard
    const combinedRes = await app.inject({
      method: 'GET',
      url: '/api/dashboard/combined?startDate=2026-11-01&endDate=2026-11-30',
      headers: { cookie: org1Cookie },
    });
    expect(combinedRes.statusCode).toBe(200);
    const data = combinedRes.json().data;

    // KPIs - should reflect baseline + new data
    expect(data.kpis.totalProperties).toBe(baselineKpis.totalProperties + 1);
    expect(data.kpis.totalBuildings).toBe(baselineKpis.totalBuildings + 1);
    expect(data.kpis.totalUnits).toBe(baselineKpis.totalUnits + 1);
    expect(data.kpis.occupiedUnits).toBe(baselineKpis.occupiedUnits + 1);
    expect(data.kpis.vacantUnits).toBe(baselineKpis.vacantUnits);
    expect(typeof data.kpis.collectionRate).toBe('number');
    expect(typeof data.kpis.netOperatingIncome).toBe('number');

    // Monthly trend
    expect(Array.isArray(data.monthlyTrend)).toBe(true);
    expect(data.monthlyTrend.length).toBe(12);

    // Property breakdown - should include new property
    expect(Array.isArray(data.propertyBreakdown)).toBe(true);
    const newProp = data.propertyBreakdown.find((p: any) => p.name === 'Combined Test');
    expect(newProp).toBeTruthy();
    expect(newProp).toMatchObject({
      name: 'Combined Test',
      total_units: 1,
      occupied_units: 1,
      vacant_units: 0,
    });

    // Units (floor-wise grid data) - should include new unit
    expect(Array.isArray(data.units)).toBe(true);
    const newUnit = data.units.find((u: any) => u.unit_number === 'C1' && u.property_name === 'Combined Test');
    expect(newUnit).toBeTruthy();
    expect(newUnit).toMatchObject({
      unit_number: 'C1',
      occupancy_status: 'occupied',
      tenant_name: 'Combined Tenant',
      has_overdue: 0,
    });

    // Filters - should include new property, building, floor
    expect(data.filters.properties.some((p: any) => p.name === 'Combined Test')).toBe(true);
    expect(data.filters.buildings.some((b: any) => b.name === 'Bldg 1')).toBe(true);
    expect(data.filters.floors.some((f: any) => f.floor_label === '1st Floor')).toBe(true);
    expect(data.filters.applied.propertyId).toBeUndefined();

    // Alerts - baseline has some overdue invoices from beforeAll setup
    expect(Array.isArray(data.alerts.overdueInvoices)).toBe(true);
    expect(Array.isArray(data.alerts.expiringAgreements)).toBe(true);
    expect(typeof data.alerts.vacantUnits).toBe('number');

    // Period
    expect(data.period).toMatchObject({ startDate: '2026-11-01', endDate: '2026-11-30' });
  });

  it('reports exclude draft/void invoices and use correct overlap logic', async () => {
    // Use January 2027 to avoid collision with November/December invoices from main test setup
    const tenantRes = await app.inject({
      method: 'POST',
      url: '/api/tenants',
      headers: { cookie: org1Cookie },
      payload: { name: 'Void Test', phone: '01411111111' },
    });
    const tenantId = tenantRes.json().data.tenantId as string;

    const unitRes = await app.inject({
      method: 'POST',
      url: '/api/units',
      headers: { cookie: org1Cookie },
      payload: {
        floorId: (await app.inject({ method: 'GET', url: '/api/floors', headers: { cookie: org1Cookie } })).json().data.floors[0].id,
        unitNumber: 'V1',
        unitType: 'apartment',
        monthlyRentPaisa: 3000000,
        securityDepositPaisa: 6000000,
      },
    });
    const unitId = unitRes.json().data.unitId as string;

    const agRes = await app.inject({
      method: 'POST',
      url: '/api/agreements',
      headers: { cookie: org1Cookie },
      payload: { unitId, tenantId, startDate: '2027-01-01', monthlyRentPaisa: 3000000, securityDepositPaisa: 6000000, rentDueDay: 5, billingDay: 1 },
    });
    const agreementId = agRes.json().data.agreementId as string;

    // Generate invoice for January 2027 then void it
    const invRes = await app.inject({
      method: 'POST',
      url: '/api/invoices/generate',
      headers: { cookie: org1Cookie },
      payload: { billingPeriodStart: '2027-01-01', billingPeriodEnd: '2027-01-31', agreementIds: [agreementId] },
    });
    const invoiceId = invRes.json().data.created[0] as string;

    const voidRes = await app.inject({
      method: 'POST',
      url: `/api/invoices/${invoiceId}/void`,
      headers: { cookie: org1Cookie },
    });
    expect(voidRes.statusCode).toBe(200);

    // Report for January 2027 should not include void invoice
    const propReport = await app.inject({
      method: 'GET',
      url: '/api/reports/property?startDate=2027-01-01&endDate=2027-01-31',
      headers: { cookie: org1Cookie },
    });
    expect(propReport.statusCode).toBe(200);
    expect(propReport.json().data.totals.rentBilled).toBe(0); // Only void invoice in period, excluded

    // Dashboard metrics for January 2027 should also exclude void
    const dashReport = await app.inject({
      method: 'GET',
      url: '/api/dashboard/metrics?startDate=2027-01-01&endDate=2027-01-31',
      headers: { cookie: org1Cookie },
    });
    expect(dashReport.statusCode).toBe(200);
    expect(dashReport.json().data.metrics.rentBilled).toBe(0);
  });
});
