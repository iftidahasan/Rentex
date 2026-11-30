import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { getDatabase, withTransaction, auditLog } from '../db/database.js';
import { generateId, getCurrentDateTimeInDhaka } from '../../shared/utils.js';
import { requireOrgAccess, requireRole } from '../utils/auth.js';
import {
  propertyOwnerSchema,
  propertySchema,
  buildingSchema,
  floorSchema,
  rentalUnitSchema,
} from '../utils/validation.js';

export async function propertyRoutes(app: FastifyInstance) {
  // ========== Property Owners ==========
  app.get('/api/owners', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const db = getDatabase();

    const owners = db.prepare(`
      SELECT * FROM property_owners WHERE organization_id = ? ORDER BY created_at
    `).all(user.organization_id);

    return { success: true, data: { owners } };
  });

  app.post('/api/owners', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'property_manager']);
    const input = propertyOwnerSchema.parse(request.body);
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    const ownerId = generateId();
    db.prepare(`
      INSERT INTO property_owners (id, organization_id, name, phone, email, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(ownerId, user.organization_id, input.name, input.phone, input.email || null, input.notes || null, now, now);

    auditLog(user.organization_id, user.id, 'property_owner', ownerId, 'create', null, input);

    return { success: true, data: { ownerId } };
  });

  app.patch('/api/owners/:ownerId', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'property_manager']);
    const params = z.object({ ownerId: z.string().uuid() }).parse(request.params);
    const input = propertyOwnerSchema.partial().parse(request.body);
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    const owner = db.prepare('SELECT * FROM property_owners WHERE id = ? AND organization_id = ?')
      .get(params.ownerId, user.organization_id) as {
      id: string;
      organization_id: string;
      name: string;
      phone: string;
      email: string | null;
      notes: string | null;
      created_at: string;
      updated_at: string;
    } | null;

    if (!owner) {
      return reply.code(404).send({ success: false, error: 'Owner not found' });
    }

    const updates: string[] = [];
    const values: unknown[] = [];

    for (const [key, value] of Object.entries(input)) {
      if (value !== undefined) {
        updates.push(`${key} = ?`);
        values.push(value);
      }
    }

    if (updates.length > 0) {
      updates.push('updated_at = ?');
      values.push(now);
      values.push(params.ownerId);
      db.prepare(`UPDATE property_owners SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    }

    auditLog(user.organization_id, user.id, 'property_owner', params.ownerId, 'update', owner, input);

    return { success: true, message: 'Owner updated' };
  });

  app.delete('/api/owners/:ownerId', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin']);
    const params = z.object({ ownerId: z.string().uuid() }).parse(request.params);
    const db = getDatabase();

    const owner = db.prepare('SELECT * FROM property_owners WHERE id = ? AND organization_id = ?')
      .get(params.ownerId, user.organization_id) as {
      id: string;
      organization_id: string;
      name: string;
      phone: string;
      email: string | null;
      notes: string | null;
      created_at: string;
      updated_at: string;
    } | null;

    if (!owner) {
      return reply.code(404).send({ success: false, error: 'Owner not found' });
    }

    // Check if owner has properties
    const propCount = db.prepare('SELECT COUNT(*) as count FROM properties WHERE owner_id = ?')
      .get(params.ownerId) as { count: number };

    if (propCount.count > 0) {
      return reply.code(400).send({ success: false, error: 'Cannot delete owner with existing properties' });
    }

    db.prepare('DELETE FROM property_owners WHERE id = ?').run(params.ownerId);

    auditLog(user.organization_id, user.id, 'property_owner', params.ownerId, 'delete', owner, null);

    return { success: true, message: 'Owner deleted' };
  });

  // ========== Properties ==========
  app.get('/api/properties', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const db = getDatabase();

    const query = z.object({
      ownerId: z.string().uuid().optional(),
      status: z.enum(['active', 'inactive', 'under_construction']).optional(),
    }).parse(request.query);

    let sql = 'SELECT p.*, po.name as owner_name FROM properties p JOIN property_owners po ON p.owner_id = po.id WHERE p.organization_id = ?';
    const params: unknown[] = [user.organization_id];

    if (query.ownerId) {
      sql += ' AND p.owner_id = ?';
      params.push(query.ownerId);
    }
    if (query.status) {
      sql += ' AND p.status = ?';
      params.push(query.status);
    }

    sql += ' ORDER BY p.created_at';

    const properties = db.prepare(sql).all(...params);

    return { success: true, data: { properties } };
  });

  app.get('/api/properties/:propertyId', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const params = z.object({ propertyId: z.string().uuid() }).parse(request.params);
    const db = getDatabase();

    const property = db.prepare(`
      SELECT p.*, po.name as owner_name
      FROM properties p
      JOIN property_owners po ON p.owner_id = po.id
      WHERE p.id = ? AND p.organization_id = ?
    `).get(params.propertyId, user.organization_id) as {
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
    } | null;

    if (!property) {
      return reply.code(404).send({ success: false, error: 'Property not found' });
    }

    // Get buildings with floor/unit counts
    const buildings = db.prepare(`
      SELECT b.*,
        (SELECT COUNT(*) FROM floors f WHERE f.building_id = b.id) as floor_count,
        (SELECT COUNT(*) FROM rental_units ru JOIN floors f ON ru.floor_id = f.id WHERE f.building_id = b.id) as unit_count,
        (SELECT COUNT(*) FROM rental_units ru JOIN floors f ON ru.floor_id = f.id WHERE f.building_id = b.id AND ru.occupancy_status = 'occupied') as occupied_units
      FROM buildings b
      WHERE b.property_id = ? AND b.organization_id = ?
      ORDER BY b.created_at
    `).all(params.propertyId, user.organization_id);

    return { success: true, data: { property, buildings } };
  });

  app.post('/api/properties', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'property_manager']);
    const input = propertySchema.parse(request.body);
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    // Verify owner belongs to organization
    const owner = db.prepare('SELECT id FROM property_owners WHERE id = ? AND organization_id = ?')
      .get(input.ownerId, user.organization_id);

    if (!owner) {
      return reply.code(400).send({ success: false, error: 'Invalid owner' });
    }

    const propertyId = generateId();
    db.prepare(`
      INSERT INTO properties (id, organization_id, owner_id, name, property_type, address, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(propertyId, user.organization_id, input.ownerId, input.name, input.propertyType, input.address, input.status, now, now);

    auditLog(user.organization_id, user.id, 'property', propertyId, 'create', null, input);

    return { success: true, data: { propertyId } };
  });

  app.patch('/api/properties/:propertyId', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'property_manager']);
    const params = z.object({ propertyId: z.string().uuid() }).parse(request.params);
    const input = propertySchema.partial().parse(request.body);
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    const property = db.prepare('SELECT * FROM properties WHERE id = ? AND organization_id = ?')
      .get(params.propertyId, user.organization_id) as {
      id: string;
      organization_id: string;
      owner_id: string;
      name: string;
      property_type: string;
      address: string;
      status: string;
      created_at: string;
      updated_at: string;
    } | null;

    if (!property) {
      return reply.code(404).send({ success: false, error: 'Property not found' });
    }

    if (input.ownerId) {
      const owner = db.prepare('SELECT id FROM property_owners WHERE id = ? AND organization_id = ?')
        .get(input.ownerId, user.organization_id);
      if (!owner) {
        return reply.code(400).send({ success: false, error: 'Invalid owner' });
      }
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
      values.push(params.propertyId);
      db.prepare(`UPDATE properties SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    }

    auditLog(user.organization_id, user.id, 'property', params.propertyId, 'update', property, input);

    return { success: true, message: 'Property updated' };
  });

  app.delete('/api/properties/:propertyId', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin']);
    const params = z.object({ propertyId: z.string().uuid() }).parse(request.params);
    const db = getDatabase();

    const property = db.prepare('SELECT * FROM properties WHERE id = ? AND organization_id = ?')
      .get(params.propertyId, user.organization_id) as {
      id: string;
      organization_id: string;
      owner_id: string;
      name: string;
      property_type: string;
      address: string;
      status: string;
      created_at: string;
      updated_at: string;
    } | null;

    if (!property) {
      return reply.code(404).send({ success: false, error: 'Property not found' });
    }

    // Check for buildings
    const buildingCount = db.prepare('SELECT COUNT(*) as count FROM buildings WHERE property_id = ?')
      .get(params.propertyId) as { count: number };

    if (buildingCount.count > 0) {
      return reply.code(400).send({ success: false, error: 'Cannot delete property with existing buildings' });
    }

    db.prepare('DELETE FROM properties WHERE id = ?').run(params.propertyId);

    auditLog(user.organization_id, user.id, 'property', params.propertyId, 'delete', property, null);

    return { success: true, message: 'Property deleted' };
  });

  // ========== Buildings ==========
  app.get('/api/buildings', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const db = getDatabase();

    const query = z.object({ propertyId: z.string().uuid().optional() }).parse(request.query);

    let sql = `
      SELECT b.*, p.name as property_name,
        (SELECT COUNT(*) FROM floors f WHERE f.building_id = b.id AND f.organization_id = b.organization_id) as floor_count,
        (SELECT COUNT(*) FROM rental_units ru JOIN floors f ON ru.floor_id = f.id WHERE f.building_id = b.id AND ru.organization_id = b.organization_id) as unit_count,
        (SELECT COUNT(*) FROM rental_units ru JOIN floors f ON ru.floor_id = f.id WHERE f.building_id = b.id AND ru.organization_id = b.organization_id AND ru.occupancy_status = 'occupied') as occupied_units
      FROM buildings b
      JOIN properties p ON b.property_id = p.id
      WHERE b.organization_id = ?
    `;
    const params: unknown[] = [user.organization_id];

    if (query.propertyId) {
      sql += ' AND b.property_id = ?';
      params.push(query.propertyId);
    }

    sql += ' ORDER BY b.created_at';

    const buildings = db.prepare(sql).all(...params);

    return { success: true, data: { buildings } };
  });

  app.post('/api/buildings', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'property_manager']);
    const input = buildingSchema.parse(request.body);
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    // Verify property belongs to organization
    const property = db.prepare('SELECT id FROM properties WHERE id = ? AND organization_id = ?')
      .get(input.propertyId, user.organization_id);

    if (!property) {
      return reply.code(400).send({ success: false, error: 'Invalid property' });
    }

    const buildingId = generateId();
    db.prepare(`
      INSERT INTO buildings (id, organization_id, property_id, name, address, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(buildingId, user.organization_id, input.propertyId, input.name, input.address || null, input.notes || null, now, now);

    auditLog(user.organization_id, user.id, 'building', buildingId, 'create', null, input);

    return { success: true, data: { buildingId } };
  });

  app.patch('/api/buildings/:buildingId', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'property_manager']);
    const params = z.object({ buildingId: z.string().uuid() }).parse(request.params);
    const input = buildingSchema.partial().parse(request.body);
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    const building = db.prepare('SELECT * FROM buildings WHERE id = ? AND organization_id = ?')
      .get(params.buildingId, user.organization_id) as {
      id: string;
      organization_id: string;
      property_id: string;
      name: string;
      address: string | null;
      notes: string | null;
      created_at: string;
      updated_at: string;
    } | null;

    if (!building) {
      return reply.code(404).send({ success: false, error: 'Building not found' });
    }

    if (input.propertyId) {
      const property = db.prepare('SELECT id FROM properties WHERE id = ? AND organization_id = ?')
        .get(input.propertyId, user.organization_id);
      if (!property) {
        return reply.code(400).send({ success: false, error: 'Invalid property' });
      }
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
      values.push(params.buildingId);
      db.prepare(`UPDATE buildings SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    }

    auditLog(user.organization_id, user.id, 'building', params.buildingId, 'update', building, input);

    return { success: true, message: 'Building updated' };
  });

  app.delete('/api/buildings/:buildingId', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin']);
    const params = z.object({ buildingId: z.string().uuid() }).parse(request.params);
    const db = getDatabase();

    const building = db.prepare('SELECT * FROM buildings WHERE id = ? AND organization_id = ?')
      .get(params.buildingId, user.organization_id) as {
      id: string;
      organization_id: string;
      property_id: string;
      name: string;
      address: string | null;
      notes: string | null;
      created_at: string;
      updated_at: string;
    } | null;

    if (!building) {
      return reply.code(404).send({ success: false, error: 'Building not found' });
    }

    const floorCount = db.prepare('SELECT COUNT(*) as count FROM floors WHERE building_id = ?')
      .get(params.buildingId) as { count: number };

    if (floorCount.count > 0) {
      return reply.code(400).send({ success: false, error: 'Cannot delete building with existing floors' });
    }

    db.prepare('DELETE FROM buildings WHERE id = ?').run(params.buildingId);

    auditLog(user.organization_id, user.id, 'building', params.buildingId, 'delete', building, null);

    return { success: true, message: 'Building deleted' };
  });

  // ========== Floors ==========
  app.get('/api/floors', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const db = getDatabase();

    const query = z.object({ buildingId: z.string().uuid().optional() }).parse(request.query);

    let sql = `
      SELECT f.*, b.name as building_name, b.property_id, p.name as property_name
      FROM floors f
      JOIN buildings b ON f.building_id = b.id
      JOIN properties p ON b.property_id = p.id
      WHERE f.organization_id = ?
    `;
    const params: unknown[] = [user.organization_id];

    if (query.buildingId) {
      sql += ' AND f.building_id = ?';
      params.push(query.buildingId);
    }

    sql += ' ORDER BY f.building_id, f.sort_order';

    const floors = db.prepare(sql).all(...params);

    return { success: true, data: { floors } };
  });

  app.post('/api/floors', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'property_manager']);
    const input = floorSchema.parse(request.body);
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    // Verify building belongs to organization
    const building = db.prepare('SELECT id FROM buildings WHERE id = ? AND organization_id = ?')
      .get(input.buildingId, user.organization_id);

    if (!building) {
      return reply.code(400).send({ success: false, error: 'Invalid building' });
    }

    const floorId = generateId();
    db.prepare(`
      INSERT INTO floors (id, organization_id, building_id, floor_label, sort_order, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(floorId, user.organization_id, input.buildingId, input.floorLabel, input.sortOrder, now, now);

    auditLog(user.organization_id, user.id, 'floor', floorId, 'create', null, input);

    return { success: true, data: { floorId } };
  });

  app.patch('/api/floors/:floorId', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'property_manager']);
    const params = z.object({ floorId: z.string().uuid() }).parse(request.params);
    const input = floorSchema.partial().parse(request.body);
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    const floor = db.prepare('SELECT * FROM floors WHERE id = ? AND organization_id = ?')
      .get(params.floorId, user.organization_id) as {
      id: string;
      organization_id: string;
      building_id: string;
      floor_label: string;
      sort_order: number;
      created_at: string;
      updated_at: string;
    } | null;

    if (!floor) {
      return reply.code(404).send({ success: false, error: 'Floor not found' });
    }

    if (input.buildingId) {
      const building = db.prepare('SELECT id FROM buildings WHERE id = ? AND organization_id = ?')
        .get(input.buildingId, user.organization_id);
      if (!building) {
        return reply.code(400).send({ success: false, error: 'Invalid building' });
      }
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
      values.push(params.floorId);
      db.prepare(`UPDATE floors SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    }

    auditLog(user.organization_id, user.id, 'floor', params.floorId, 'update', floor, input);

    return { success: true, message: 'Floor updated' };
  });

  app.delete('/api/floors/:floorId', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin']);
    const params = z.object({ floorId: z.string().uuid() }).parse(request.params);
    const db = getDatabase();

    const floor = db.prepare('SELECT * FROM floors WHERE id = ? AND organization_id = ?')
      .get(params.floorId, user.organization_id) as {
      id: string;
      organization_id: string;
      building_id: string;
      floor_label: string;
      sort_order: number;
      created_at: string;
      updated_at: string;
    } | null;

    if (!floor) {
      return reply.code(404).send({ success: false, error: 'Floor not found' });
    }

    const unitCount = db.prepare('SELECT COUNT(*) as count FROM rental_units WHERE floor_id = ?')
      .get(params.floorId) as { count: number };

    if (unitCount.count > 0) {
      return reply.code(400).send({ success: false, error: 'Cannot delete floor with existing units' });
    }

    db.prepare('DELETE FROM floors WHERE id = ?').run(params.floorId);

    auditLog(user.organization_id, user.id, 'floor', params.floorId, 'delete', floor, null);

    return { success: true, message: 'Floor deleted' };
  });

  // ========== Rental Units ==========
  app.get('/api/units', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const db = getDatabase();

    const query = z.object({
      floorId: z.string().uuid().optional(),
      buildingId: z.string().uuid().optional(),
      propertyId: z.string().uuid().optional(),
      status: z.enum(['vacant', 'occupied', 'maintenance']).optional(),
    }).parse(request.query);

    let sql = `
      SELECT ru.*, f.floor_label, f.sort_order as floor_order, b.id as building_id, b.name as building_name, p.id as property_id, p.name as property_name
      FROM rental_units ru
      JOIN floors f ON ru.floor_id = f.id
      JOIN buildings b ON f.building_id = b.id
      JOIN properties p ON b.property_id = p.id
      WHERE ru.organization_id = ?
    `;
    const params: unknown[] = [user.organization_id];

    if (query.floorId) {
      sql += ' AND ru.floor_id = ?';
      params.push(query.floorId);
    }
    if (query.buildingId) {
      sql += ' AND b.id = ?';
      params.push(query.buildingId);
    }
    if (query.propertyId) {
      sql += ' AND p.id = ?';
      params.push(query.propertyId);
    }
    if (query.status) {
      sql += ' AND ru.occupancy_status = ?';
      params.push(query.status);
    }

    sql += ' ORDER BY b.name, f.sort_order, ru.unit_number';

    const units = db.prepare(sql).all(...params);

    return { success: true, data: { units } };
  });

  app.post('/api/units', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'property_manager']);
    const input = rentalUnitSchema.parse(request.body);
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    // Verify floor belongs to organization
    const floor = db.prepare(`
      SELECT f.id FROM floors f
      JOIN buildings b ON f.building_id = b.id
      WHERE f.id = ? AND f.organization_id = ?
    `).get(input.floorId, user.organization_id);

    if (!floor) {
      return reply.code(400).send({ success: false, error: 'Invalid floor' });
    }

    const unitId = generateId();
    db.prepare(`
      INSERT INTO rental_units (id, organization_id, floor_id, unit_number, unit_type, monthly_rent_paisa, security_deposit_paisa, occupancy_status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(unitId, user.organization_id, input.floorId, input.unitNumber, input.unitType, input.monthlyRentPaisa, input.securityDepositPaisa, 'vacant', now, now);

    auditLog(user.organization_id, user.id, 'rental_unit', unitId, 'create', null, input);

    return { success: true, data: { unitId } };
  });

  app.patch('/api/units/:unitId', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin', 'property_manager']);
    const params = z.object({ unitId: z.string().uuid() }).parse(request.params);
    const input = rentalUnitSchema.partial().parse(request.body);
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    const unit = db.prepare('SELECT * FROM rental_units WHERE id = ? AND organization_id = ?')
      .get(params.unitId, user.organization_id) as {
      id: string;
      organization_id: string;
      floor_id: string;
      unit_number: string;
      unit_type: string;
      monthly_rent_paisa: number;
      security_deposit_paisa: number;
      occupancy_status: string;
      created_at: string;
      updated_at: string;
    } | null;

    if (!unit) {
      return reply.code(404).send({ success: false, error: 'Unit not found' });
    }

    if (input.floorId) {
      const floor = db.prepare(`
        SELECT f.id FROM floors f
        JOIN buildings b ON f.building_id = b.id
        WHERE f.id = ? AND f.organization_id = ?
      `).get(input.floorId, user.organization_id);
      if (!floor) {
        return reply.code(400).send({ success: false, error: 'Invalid floor' });
      }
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
      values.push(params.unitId);
      db.prepare(`UPDATE rental_units SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    }

    auditLog(user.organization_id, user.id, 'rental_unit', params.unitId, 'update', unit, input);

    return { success: true, message: 'Unit updated' };
  });

  app.delete('/api/units/:unitId', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin']);
    const params = z.object({ unitId: z.string().uuid() }).parse(request.params);
    const db = getDatabase();

    const unit = db.prepare('SELECT * FROM rental_units WHERE id = ? AND organization_id = ?')
      .get(params.unitId, user.organization_id) as {
      id: string;
      organization_id: string;
      floor_id: string;
      unit_number: string;
      unit_type: string;
      monthly_rent_paisa: number;
      security_deposit_paisa: number;
      occupancy_status: string;
      created_at: string;
      updated_at: string;
    } | null;

    if (!unit) {
      return reply.code(404).send({ success: false, error: 'Unit not found' });
    }

    // Protect financial/rental history: block delete if unit has any agreements
    const anyAgreement = db.prepare(`
      SELECT id FROM rental_agreements WHERE unit_id = ? LIMIT 1
    `).get(params.unitId);

    if (anyAgreement) {
      return reply.code(400).send({
        success: false,
        error: 'Cannot delete unit with rental agreement history. Set status to maintenance instead.',
      });
    }

    db.prepare('DELETE FROM rental_units WHERE id = ?').run(params.unitId);

    auditLog(user.organization_id, user.id, 'rental_unit', params.unitId, 'delete', unit, null);

    return { success: true, message: 'Unit deleted' };
  });
}