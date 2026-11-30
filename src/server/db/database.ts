import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { generateId, getCurrentDateTimeInDhaka } from '../../shared/utils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function findProjectRoot(startDir: string): string {
  let dir = startDir;
  for (let i = 0; i < 6; i++) {
    if (fs.existsSync(path.join(dir, 'package.json'))) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return process.cwd();
}

const DEFAULT_DB_PATH = path.join(findProjectRoot(__dirname), 'data/rentex.db');

let db: Database.Database | null = null;
let currentDbPath: string | null = null;

export function getDatabase(): Database.Database {
  const targetPath = process.env.DATABASE_PATH || DEFAULT_DB_PATH;
  if (!db || currentDbPath !== targetPath) {
    if (db) {
      db.close();
      db = null;
    }
    if (targetPath !== ':memory:') {
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    }
    db = new Database(targetPath);
    currentDbPath = targetPath;
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    db.pragma('busy_timeout = 5000');
  }
  return db;
}

export function closeDatabase(): void {
  if (db) {
    db.close();
    db = null;
    currentDbPath = null;
  }
}

function ensureColumnExists(database: Database.Database, table: string, column: string, definition: string): void {
  const cols = database.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some(c => c.name === column)) {
    database.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export function runMigrations(): void {
  const database = getDatabase();

  database.exec(`
    CREATE TABLE IF NOT EXISTS organizations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('individual_landlord', 'property_management_company')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      phone TEXT,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      organization_id TEXT NOT NULL,
      data TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

    CREATE TABLE IF NOT EXISTS organization_members (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin', 'property_manager', 'accountant', 'staff', 'owner')),
      status TEXT NOT NULL CHECK (status IN ('active', 'invited', 'suspended')) DEFAULT 'active',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(organization_id, user_id),
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS property_owners (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS properties (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      owner_id TEXT NOT NULL,
      name TEXT NOT NULL,
      property_type TEXT NOT NULL CHECK (property_type IN ('residential', 'commercial', 'mixed')),
      address TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('active', 'inactive', 'under_construction')) DEFAULT 'active',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
      FOREIGN KEY (owner_id) REFERENCES property_owners(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS buildings (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      property_id TEXT NOT NULL,
      name TEXT NOT NULL,
      address TEXT,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS floors (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      building_id TEXT NOT NULL,
      floor_label TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
      FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS rental_units (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      floor_id TEXT NOT NULL,
      unit_number TEXT NOT NULL,
      unit_type TEXT NOT NULL CHECK (unit_type IN ('apartment', 'office', 'shop', 'warehouse', 'other')),
      monthly_rent_paisa INTEGER NOT NULL DEFAULT 0,
      security_deposit_paisa INTEGER NOT NULL DEFAULT 0,
      occupancy_status TEXT NOT NULL CHECK (occupancy_status IN ('vacant', 'occupied', 'maintenance')) DEFAULT 'vacant',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(floor_id, unit_number),
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
      FOREIGN KEY (floor_id) REFERENCES floors(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tenants (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT,
      id_reference TEXT,
      emergency_contact TEXT,
      status TEXT NOT NULL CHECK (status IN ('active', 'inactive', 'moved_out')) DEFAULT 'active',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS rental_agreements (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      unit_id TEXT NOT NULL,
      tenant_id TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT,
      monthly_rent_paisa INTEGER NOT NULL,
      security_deposit_paisa INTEGER NOT NULL DEFAULT 0,
      rent_due_day INTEGER NOT NULL CHECK (rent_due_day BETWEEN 1 AND 31),
      billing_day INTEGER NOT NULL CHECK (billing_day BETWEEN 1 AND 31) DEFAULT 1,
      status TEXT NOT NULL CHECK (status IN ('active', 'expired', 'terminated', 'pending')) DEFAULT 'active',
      terms TEXT,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
      FOREIGN KEY (unit_id) REFERENCES rental_units(id) ON DELETE CASCADE,
      FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_active_agreement_per_unit
      ON rental_agreements(unit_id)
      WHERE status = 'active';

    CREATE TABLE IF NOT EXISTS rent_invoices (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      agreement_id TEXT NOT NULL,
      billing_period_start TEXT NOT NULL,
      billing_period_end TEXT NOT NULL,
      issue_date TEXT NOT NULL,
      due_date TEXT NOT NULL,
      rent_amount_paisa INTEGER NOT NULL,
      additional_charges_paisa INTEGER NOT NULL DEFAULT 0,
      discount_paisa INTEGER NOT NULL DEFAULT 0,
      total_paisa INTEGER NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('draft', 'issued', 'paid', 'partial', 'overdue', 'void')) DEFAULT 'draft',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(agreement_id, billing_period_start, billing_period_end),
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
      FOREIGN KEY (agreement_id) REFERENCES rental_agreements(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      tenant_id TEXT NOT NULL,
      invoice_id TEXT,
      amount_paisa INTEGER NOT NULL,
      payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'bank', 'bkash', 'nagad', 'other')),
      transaction_reference TEXT,
      idempotency_key TEXT,
      paid_at TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('posted', 'reversed')) DEFAULT 'posted',
      recorded_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
      FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
      FOREIGN KEY (invoice_id) REFERENCES rent_invoices(id) ON DELETE SET NULL,
      FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS expense_categories (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
      UNIQUE(organization_id, name)
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      property_id TEXT NOT NULL,
      unit_id TEXT,
      category_id TEXT NOT NULL,
      amount_paisa INTEGER NOT NULL,
      expense_date TEXT NOT NULL,
      description TEXT NOT NULL,
      receipt_reference TEXT,
      status TEXT NOT NULL CHECK (status IN ('recorded', 'voided')) DEFAULT 'recorded',
      recorded_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
      FOREIGN KEY (unit_id) REFERENCES rental_units(id) ON DELETE SET NULL,
      FOREIGN KEY (category_id) REFERENCES expense_categories(id) ON DELETE CASCADE,
      FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS rent_reminders (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      invoice_id TEXT NOT NULL,
      tenant_id TEXT NOT NULL,
      channel TEXT NOT NULL CHECK (channel IN ('whatsapp')) DEFAULT 'whatsapp',
      language TEXT NOT NULL CHECK (language IN ('en', 'bn')) DEFAULT 'en',
      phone_normalized TEXT NOT NULL,
      message_text TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('opened_whatsapp')) DEFAULT 'opened_whatsapp',
      initiated_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
      FOREIGN KEY (invoice_id) REFERENCES rent_invoices(id) ON DELETE CASCADE,
      FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
      FOREIGN KEY (initiated_by) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      recipient_user_id TEXT,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      read_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
      FOREIGN KEY (recipient_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      actor_user_id TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      action TEXT NOT NULL,
      before_json TEXT,
      after_json TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
      FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_org_members_org ON organization_members(organization_id);
    CREATE INDEX IF NOT EXISTS idx_org_members_user ON organization_members(user_id);
    CREATE INDEX IF NOT EXISTS idx_properties_org ON properties(organization_id);
    CREATE INDEX IF NOT EXISTS idx_properties_owner ON properties(owner_id);
    CREATE INDEX IF NOT EXISTS idx_buildings_org ON buildings(organization_id);
    CREATE INDEX IF NOT EXISTS idx_buildings_property ON buildings(property_id);
    CREATE INDEX IF NOT EXISTS idx_floors_org ON floors(organization_id);
    CREATE INDEX IF NOT EXISTS idx_floors_building ON floors(building_id);
    CREATE INDEX IF NOT EXISTS idx_units_org ON rental_units(organization_id);
    CREATE INDEX IF NOT EXISTS idx_units_floor ON rental_units(floor_id);
    CREATE INDEX IF NOT EXISTS idx_units_status ON rental_units(occupancy_status);
    CREATE INDEX IF NOT EXISTS idx_tenants_org ON tenants(organization_id);
    CREATE INDEX IF NOT EXISTS idx_agreements_org ON rental_agreements(organization_id);
    CREATE INDEX IF NOT EXISTS idx_agreements_unit ON rental_agreements(unit_id);
    CREATE INDEX IF NOT EXISTS idx_agreements_tenant ON rental_agreements(tenant_id);
    CREATE INDEX IF NOT EXISTS idx_agreements_status ON rental_agreements(status);
    CREATE INDEX IF NOT EXISTS idx_invoices_org ON rent_invoices(organization_id);
    CREATE INDEX IF NOT EXISTS idx_invoices_agreement ON rent_invoices(agreement_id);
    CREATE INDEX IF NOT EXISTS idx_invoices_due ON rent_invoices(due_date, status);
    CREATE INDEX IF NOT EXISTS idx_payments_org ON payments(organization_id);
    CREATE INDEX IF NOT EXISTS idx_payments_invoice ON payments(invoice_id);
    CREATE INDEX IF NOT EXISTS idx_payments_tenant ON payments(tenant_id);
    CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
    CREATE INDEX IF NOT EXISTS idx_payments_paid_at ON payments(paid_at);
    CREATE INDEX IF NOT EXISTS idx_expenses_org ON expenses(organization_id);
    CREATE INDEX IF NOT EXISTS idx_expenses_property ON expenses(property_id);
    CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses(category_id);
    CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(expense_date);
    CREATE INDEX IF NOT EXISTS idx_notifications_org ON notifications(organization_id);
    CREATE INDEX IF NOT EXISTS idx_audit_logs_org ON audit_logs(organization_id);
    CREATE INDEX IF NOT EXISTS idx_rent_reminders_org ON rent_reminders(organization_id);
    CREATE INDEX IF NOT EXISTS idx_rent_reminders_invoice ON rent_reminders(invoice_id);
  `);

  // Safe incremental column migrations for existing databases
  ensureColumnExists(database, 'payments', 'idempotency_key', 'TEXT');
  ensureColumnExists(database, 'payments', 'updated_at', "TEXT NOT NULL DEFAULT ''");
  ensureColumnExists(database, 'expenses', 'updated_at', "TEXT NOT NULL DEFAULT ''");

  database.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_idempotency
      ON payments(organization_id, idempotency_key)
      WHERE idempotency_key IS NOT NULL;
  `);

  seedDefaultExpenseCategories();
}

function seedDefaultExpenseCategories(): void {
  const database = getDatabase();
  const categories = [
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

  const orgs = database.prepare('SELECT id FROM organizations').all() as { id: string }[];
  const now = getCurrentDateTimeInDhaka();

  for (const org of orgs) {
    for (const name of categories) {
      try {
        database.prepare(`
          INSERT OR IGNORE INTO expense_categories (id, organization_id, name, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?)
        `).run(generateId(), org.id, name, now, now);
      } catch {
        // Ignore duplicates
      }
    }
  }
}

export function withTransaction<T>(fn: (db: Database.Database) => T): T {
  const database = getDatabase();
  const transaction = database.transaction(fn);
  return transaction(database);
}

export function auditLog(
  organizationId: string,
  actorUserId: string,
  entityType: string,
  entityId: string,
  action: string,
  before?: object | null,
  after?: object | null
): void {
  const database = getDatabase();
  database.prepare(`
    INSERT INTO audit_logs (id, organization_id, actor_user_id, entity_type, entity_id, action, before_json, after_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    generateId(),
    organizationId,
    actorUserId,
    entityType,
    entityId,
    action,
    before ? JSON.stringify(before) : null,
    after ? JSON.stringify(after) : null,
    getCurrentDateTimeInDhaka()
  );
}