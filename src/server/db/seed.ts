import { getDatabase, closeDatabase, withTransaction, auditLog } from './database.js';
import { generateId, getCurrentDateTimeInDhaka, formatDate, addMonths, getMonthStart, getMonthEnd } from '../../shared/utils.js';
import bcrypt from 'bcryptjs';
import {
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

const db = getDatabase();
const now = getCurrentDateTimeInDhaka();
const PAISA_PER_TAKA = 100;

function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10);
}

console.log('Seeding demo data...');

try {
  const existingDemo = db.prepare('SELECT id FROM users WHERE email = ?').get('demo@rentex.app');
  if (existingDemo && !process.argv.includes('--force')) {
    console.log('Demo data already exists (demo@rentex.app). Skipping seed.');
    closeDatabase();
    process.exit(0);
  }
  withTransaction((database) => {
    // Create demo organization
    const orgId = generateId();
    database.prepare(`
      INSERT OR REPLACE INTO organizations (id, name, type, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(orgId, 'Demo Landlord Properties', 'individual_landlord', now, now);

    // Create default expense categories for the organization
    const defaultCategories = [
      'Maintenance',
      'Repairs',
      'Utilities',
      'Property Tax',
      'Insurance',
      'Management Fees',
      'Cleaning',
      'Security',
      'Legal',
      'Other',
    ];
    for (const name of defaultCategories) {
      database.prepare(`
        INSERT OR IGNORE INTO expense_categories (id, organization_id, name, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?)
      `).run(generateId(), orgId, name, now, now);
    }

    // Create demo user
    const userId = generateId();
    database.prepare(`
      INSERT OR REPLACE INTO users (id, name, email, phone, password_hash, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(userId, 'Demo User', 'demo@rentex.app', '+8801712345678', hashPassword('demo123'), now, now);

    // Create organization membership
    const memberId = generateId();
    database.prepare(`
      INSERT OR REPLACE INTO organization_members (id, organization_id, user_id, role, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(memberId, orgId, userId, 'admin', 'active', now, now);

    // Create property owners
    const owner1Id = generateId();
    const owner2Id = generateId();
    database.prepare(`
      INSERT OR REPLACE INTO property_owners (id, organization_id, name, phone, email, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(owner1Id, orgId, 'Rahim Uddin', '+8801812345678', 'rahim@example.com', 'Owner of Gulshan Property', now, now);

    database.prepare(`
      INSERT OR REPLACE INTO property_owners (id, organization_id, name, phone, email, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(owner2Id, orgId, 'Karim Hassan', '+8801912345678', 'karim@example.com', 'Owner of Dhanmondi Property', now, now);

    // Create properties
    const property1Id = generateId();
    const property2Id = generateId();
    database.prepare(`
      INSERT OR REPLACE INTO properties (id, organization_id, owner_id, name, property_type, address, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(property1Id, orgId, owner1Id, 'Gulshan Heights', 'residential', 'House 12, Road 45, Gulshan-1, Dhaka-1212', 'active', now, now);

    database.prepare(`
      INSERT OR REPLACE INTO properties (id, organization_id, owner_id, name, property_type, address, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(property2Id, orgId, owner2Id, 'Dhanmondi Plaza', 'mixed', 'Plot 5, Road 27, Dhanmondi, Dhaka-1209', 'active', now, now);

    // Create buildings
    const building1Id = generateId();
    const building2Id = generateId();
    const building3Id = generateId();
    const building4Id = generateId();

    database.prepare(`
      INSERT OR REPLACE INTO buildings (id, organization_id, property_id, name, address, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(building1Id, orgId, property1Id, 'Block A', 'House 12, Road 45', 'Main residential block', now, now);

    database.prepare(`
      INSERT OR REPLACE INTO buildings (id, organization_id, property_id, name, address, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(building2Id, orgId, property1Id, 'Block B', 'House 12, Road 45', 'Secondary residential block', now, now);

    database.prepare(`
      INSERT OR REPLACE INTO buildings (id, organization_id, property_id, name, address, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(building3Id, orgId, property2Id, 'Tower A', 'Plot 5, Road 27', 'Commercial tower', now, now);

    database.prepare(`
      INSERT OR REPLACE INTO buildings (id, organization_id, property_id, name, address, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(building4Id, orgId, property2Id, 'Tower B', 'Plot 5, Road 27', 'Residential tower', now, now);

    // Create floors for each building
    const floors = [
      { buildingId: building1Id, label: 'Ground Floor', order: 0 },
      { buildingId: building1Id, label: '1st Floor', order: 1 },
      { buildingId: building1Id, label: '2nd Floor', order: 2 },
      { buildingId: building2Id, label: 'Ground Floor', order: 0 },
      { buildingId: building2Id, label: '1st Floor', order: 1 },
      { buildingId: building3Id, label: 'Ground Floor', order: 0 },
      { buildingId: building3Id, label: '1st Floor', order: 1 },
      { buildingId: building3Id, label: '2nd Floor', order: 2 },
      { buildingId: building3Id, label: '3rd Floor', order: 3 },
      { buildingId: building4Id, label: 'Ground Floor', order: 0 },
      { buildingId: building4Id, label: '1st Floor', order: 1 },
      { buildingId: building4Id, label: '2nd Floor', order: 2 },
    ];

    const floorIds: string[] = [];
    for (const floor of floors) {
      const floorId = generateId();
      floorIds.push(floorId);
      database.prepare(`
        INSERT OR REPLACE INTO floors (id, organization_id, building_id, floor_label, sort_order, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(floorId, orgId, floor.buildingId, floor.label, floor.order, now, now);
    }

    // Create rental units (at least 10 units)
    const unitsData = [
      // Building 1 - Block A (3 floors)
      { floorId: floorIds[0], number: 'G01', type: 'apartment', rent: 25000, deposit: 50000 },
      { floorId: floorIds[0], number: 'G02', type: 'apartment', rent: 25000, deposit: 50000 },
      { floorId: floorIds[1], number: '101', type: 'apartment', rent: 30000, deposit: 60000 },
      { floorId: floorIds[1], number: '102', type: 'apartment', rent: 30000, deposit: 60000 },
      { floorId: floorIds[1], number: '103', type: 'apartment', rent: 35000, deposit: 70000 },
      { floorId: floorIds[2], number: '201', type: 'apartment', rent: 30000, deposit: 60000 },
      { floorId: floorIds[2], number: '202', type: 'apartment', rent: 30000, deposit: 60000 },

      // Building 2 - Block B (2 floors)
      { floorId: floorIds[3], number: 'G01', type: 'shop', rent: 40000, deposit: 80000 },
      { floorId: floorIds[3], number: 'G02', type: 'shop', rent: 40000, deposit: 80000 },
      { floorId: floorIds[4], number: '101', type: 'apartment', rent: 28000, deposit: 56000 },
      { floorId: floorIds[4], number: '102', type: 'apartment', rent: 28000, deposit: 56000 },

      // Building 3 - Tower A (4 floors)
      { floorId: floorIds[5], number: 'G01', type: 'office', rent: 50000, deposit: 100000 },
      { floorId: floorIds[6], number: '101', type: 'office', rent: 55000, deposit: 110000 },
      { floorId: floorIds[7], number: '201', type: 'office', rent: 55000, deposit: 110000 },
      { floorId: floorIds[8], number: '301', type: 'office', rent: 60000, deposit: 120000 },

      // Building 4 - Tower B (3 floors)
      { floorId: floorIds[9], number: 'G01', type: 'apartment', rent: 35000, deposit: 70000 },
      { floorId: floorIds[10], number: '101', type: 'apartment', rent: 40000, deposit: 80000 },
      { floorId: floorIds[10], number: '102', type: 'apartment', rent: 40000, deposit: 80000 },
      { floorId: floorIds[11], number: '201', type: 'apartment', rent: 45000, deposit: 90000 },
    ];

    const unitIds: string[] = [];
    for (const unit of unitsData) {
      const unitId = generateId();
      unitIds.push(unitId);
      database.prepare(`
        INSERT OR REPLACE INTO rental_units (id, organization_id, floor_id, unit_number, unit_type, monthly_rent_paisa, security_deposit_paisa, occupancy_status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        unitId,
        orgId,
        unit.floorId,
        unit.number,
        unit.type,
        unit.rent * PAISA_PER_TAKA,
        unit.deposit * PAISA_PER_TAKA,
        'vacant',
        now,
        now
      );
    }

    // Create tenants
    const tenantsData = [
      { name: 'Ahmed Ali', phone: '+8801711111111', email: 'ahmed@example.com', unitIndex: 0 },
      { name: 'Fatima Begum', phone: '+8801722222222', email: 'fatima@example.com', unitIndex: 1 },
      { name: 'Mohammad Rafiq', phone: '+8801733333333', email: 'rafiq@example.com', unitIndex: 2 },
      { name: 'Salma Khatun', phone: '+8801744444444', email: 'salma@example.com', unitIndex: 3 },
      { name: 'Karim Uddin', phone: '+8801755555555', email: 'karim@example.com', unitIndex: 4 },
      { name: 'Rashida Akter', phone: '+8801766666666', email: 'rashida@example.com', unitIndex: 5 },
      { name: 'Abdul Hakim', phone: '+8801777777777', email: 'hakim@example.com', unitIndex: 6 },
      { name: 'Nasima Sultana', phone: '+8801788888888', email: 'nasima@example.com', unitIndex: 7 },
      { name: 'Jahanara Begum', phone: '+8801799999999', email: 'jahanara@example.com', unitIndex: 8 },
      { name: 'Shahidul Islam', phone: '+8801700000000', email: 'shahid@example.com', unitIndex: 9 },
    ];

    const tenantIds: string[] = [];
    for (const tenant of tenantsData) {
      const tenantId = generateId();
      tenantIds.push(tenantId);
      database.prepare(`
        INSERT OR REPLACE INTO tenants (id, organization_id, name, phone, email, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(tenantId, orgId, tenant.name, tenant.phone, tenant.email, 'active', now, now);

      // Update unit occupancy
      database.prepare(`
        UPDATE rental_units SET occupancy_status = ?, updated_at = ? WHERE id = ?
      `).run('occupied', now, unitIds[tenant.unitIndex]);
    }

    // Create rental agreements
    const agreementStartDate = '2026-01-01';
    const agreementIds: string[] = [];
    for (let i = 0; i < tenantsData.length; i++) {
      const agreementId = generateId();
      agreementIds.push(agreementId);
      const unit = unitsData[tenantsData[i].unitIndex];
      database.prepare(`
        INSERT OR REPLACE INTO rental_agreements (id, organization_id, unit_id, tenant_id, start_date, end_date, monthly_rent_paisa, security_deposit_paisa, rent_due_day, billing_day, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        agreementId,
        orgId,
        unitIds[tenantsData[i].unitIndex],
        tenantIds[i],
        agreementStartDate,
        null,
        unit.rent * PAISA_PER_TAKA,
        unit.deposit * PAISA_PER_TAKA,
        5, // rent due on 5th
        1, // billing on 1st
        'active',
        now,
        now
      );
    }

    // Generate rent invoices for Jan 2026 to Nov 2026 (11 months)
    for (let monthOffset = 0; monthOffset < 11; monthOffset++) {
      const billingStart = addMonths(agreementStartDate, monthOffset);
      const periodStart = getMonthStart(billingStart);
      const periodEnd = getMonthEnd(billingStart);
      const dueDate = addMonths(periodStart, 0); // Due on 5th
      const due = new Date(dueDate);
      due.setDate(5);
      const dueDateStr = formatDate(due);

      for (let i = 0; i < agreementIds.length; i++) {
        const unit = unitsData[tenantsData[i].unitIndex];
        const invoiceId = generateId();
        const totalPaisa = unit.rent * PAISA_PER_TAKA;

        let status: InvoiceStatus = 'issued';
        if (monthOffset < 10) status = 'paid'; // First 10 months paid
        else if (monthOffset === 10) status = 'partial'; // Current month partial

        database.prepare(`
          INSERT OR REPLACE INTO rent_invoices (id, organization_id, agreement_id, billing_period_start, billing_period_end, issue_date, due_date, rent_amount_paisa, additional_charges_paisa, discount_paisa, total_paisa, status, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          invoiceId,
          orgId,
          agreementIds[i],
          periodStart,
          periodEnd,
          periodStart,
          dueDateStr,
          totalPaisa,
          0,
          0,
          totalPaisa,
          status,
          now,
          now
        );

        // Add payments for paid months
        if (status === 'paid') {
          const paymentId = generateId();
          const paidAt = addMonths(periodStart, 0);
          const paidDate = new Date(paidAt);
          paidDate.setDate(3); // Paid on 3rd
          const paidAtStr = formatDate(paidDate, 'yyyy-MM-dd HH:mm:ss');

          database.prepare(`
            INSERT OR REPLACE INTO payments (id, organization_id, tenant_id, invoice_id, amount_paisa, payment_method, transaction_reference, paid_at, status, recorded_by, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            paymentId,
            orgId,
            tenantIds[i],
            invoiceId,
            totalPaisa,
            'cash',
            `CASH-${monthOffset + 1}-${i + 1}`,
            paidAtStr,
            'posted',
            userId,
            now,
            now
          );
        } else if (status === 'partial') {
          // Partial payment for current month
          const paymentId = generateId();
          const paidAt = addMonths(periodStart, 0);
          const paidDate = new Date(paidAt);
          paidDate.setDate(3);
          const paidAtStr = formatDate(paidDate, 'yyyy-MM-dd HH:mm:ss');
          const partialAmount = Math.floor(unit.rent * PAISA_PER_TAKA * 0.6); // 60% paid

          database.prepare(`
            INSERT OR REPLACE INTO payments (id, organization_id, tenant_id, invoice_id, amount_paisa, payment_method, transaction_reference, paid_at, status, recorded_by, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            paymentId,
            orgId,
            tenantIds[i],
            invoiceId,
            partialAmount,
            'bkash',
            `BKASH-${monthOffset + 1}-${i + 1}`,
            paidAtStr,
            'posted',
            userId,
            now,
            now
          );
        }
      }
    }

    // Add some expenses
    const expenseCategories = database.prepare('SELECT id, name FROM expense_categories WHERE organization_id = ?').all(orgId) as { id: string; name: string }[];
    const catMap = new Map(expenseCategories.map(c => [c.name, c.id]));

    const expensesData = [
      { propertyId: property1Id, unitIndex: 0, category: 'Maintenance', amount: 5000, date: '2026-02-15', desc: 'Plumbing repair in unit G01' },
      { propertyId: property1Id, unitIndex: 2, category: 'Repairs', amount: 8000, date: '2026-03-20', desc: 'AC unit repair' },
      { propertyId: property1Id, unitIndex: null, category: 'Property Tax', amount: 25000, date: '2026-04-01', desc: 'Annual property tax' },
      { propertyId: property2Id, unitIndex: 7, category: 'Cleaning', amount: 3000, date: '2026-05-10', desc: 'Common area cleaning' },
      { propertyId: property2Id, unitIndex: null, category: 'Utilities', amount: 12000, date: '2026-06-15', desc: 'Water bill for building' },
      { propertyId: property1Id, unitIndex: 5, category: 'Maintenance', amount: 4500, date: '2026-07-22', desc: 'Electrical wiring fix' },
      { propertyId: property2Id, unitIndex: 10, category: 'Insurance', amount: 15000, date: '2026-08-01', desc: 'Property insurance renewal' },
    ];

    for (const exp of expensesData) {
      const expenseId = generateId();
      const categoryId = catMap.get(exp.category) || expenseCategories[0]?.id;
      const unitId = exp.unitIndex !== null ? unitIds[exp.unitIndex] : null;

      database.prepare(`
        INSERT OR REPLACE INTO expenses (id, organization_id, property_id, unit_id, category_id, amount_paisa, expense_date, description, receipt_reference, status, recorded_by, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        expenseId,
        orgId,
        exp.propertyId,
        unitId,
        categoryId,
        exp.amount * PAISA_PER_TAKA,
        exp.date,
        exp.desc,
        `REC-${Date.now()}`,
        'recorded',
        userId,
        now,
        now
      );
    }

    console.log('Demo data seeded successfully!');
    console.log('Login: demo@rentex.app / demo123');
  });
} catch (error) {
  console.error('Seeding failed:', error);
  process.exit(1);
} finally {
  closeDatabase();
}