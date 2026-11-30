import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { getDatabase, auditLog } from '../db/database.js';
import { generateId, getCurrentDateTimeInDhaka } from '../../shared/utils.js';
import { requireOrgAccess, requireRole } from '../utils/auth.js';
import { memberInviteSchema, memberUpdateSchema } from '../utils/validation.js';

export async function organizationRoutes(app: FastifyInstance) {
  // Get current organization details
  app.get('/api/organizations/current', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const db = getDatabase();

    const org = db.prepare(`
      SELECT id, name, type, created_at, updated_at FROM organizations WHERE id = ?
    `).get(user.organization_id) as { id: string; name: string; type: string; created_at: string; updated_at: string } | undefined;

    if (!org) {
      return reply.code(404).send({ success: false, error: 'Organization not found' });
    }

    return { success: true, data: { organization: org } };
  });

  // Get organization members
  app.get('/api/organizations/members', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireOrgAccess(sessionId);
    const db = getDatabase();

    const members = db.prepare(`
      SELECT om.id, om.role, om.status, om.created_at, u.id as user_id, u.name, u.email, u.phone
      FROM organization_members om
      JOIN users u ON om.user_id = u.id
      WHERE om.organization_id = ?
      ORDER BY om.created_at
    `).all(user.organization_id) as Array<{
      id: string;
      role: string;
      status: string;
      created_at: string;
      user_id: string;
      name: string;
      email: string;
      phone: string | null;
    }>;

    return { success: true, data: { members } };
  });

  // Invite member
  app.post('/api/organizations/members', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin']);
    const input = memberInviteSchema.parse(request.body);
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    // Check if user exists
    let targetUser = db.prepare('SELECT id FROM users WHERE email = ?').get(input.email) as { id: string } | undefined;

    if (!targetUser) {
      // Create invited user (they'll set password on first login)
      targetUser = { id: generateId() };
      db.prepare(`
        INSERT INTO users (id, name, email, password_hash, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(targetUser.id, input.email.split('@')[0], input.email, '', now, now);
    }

    // Check if already a member
    const existing = db.prepare('SELECT id FROM organization_members WHERE organization_id = ? AND user_id = ?')
      .get(user.organization_id, targetUser.id);

    if (existing) {
      return reply.code(400).send({ success: false, error: 'User is already a member' });
    }

    const memberId = generateId();
    db.prepare(`
      INSERT INTO organization_members (id, organization_id, user_id, role, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(memberId, user.organization_id, targetUser.id, input.role, 'invited', now, now);

    auditLog(user.organization_id, user.id, 'organization_member', memberId, 'invite', null, {
      email: input.email,
      role: input.role,
    });

    return { success: true, data: { memberId } };
  });

  // Update member
  app.patch('/api/organizations/members/:memberId', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin']);
    const params = z.object({ memberId: z.string().uuid() }).parse(request.params);
    const input = memberUpdateSchema.parse(request.body);
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    const member = db.prepare('SELECT * FROM organization_members WHERE id = ? AND organization_id = ?')
      .get(params.memberId, user.organization_id) as { id: string; user_id: string; role: string; status: string } | undefined;

    if (!member) {
      return reply.code(404).send({ success: false, error: 'Member not found' });
    }

    // Prevent demoting the last admin
    if (input.role && input.role !== 'admin' && member.role === 'admin') {
      const adminCount = db.prepare(`
        SELECT COUNT(*) as count FROM organization_members WHERE organization_id = ? AND role = 'admin' AND status = 'active'
      `).get(user.organization_id) as { count: number };

      if (adminCount.count <= 1) {
        return reply.code(400).send({ success: false, error: 'Cannot demote the last admin' });
      }
    }

    const updates: string[] = [];
    const values: unknown[] = [];

    if (input.role !== undefined) {
      updates.push('role = ?');
      values.push(input.role);
    }
    if (input.status !== undefined) {
      updates.push('status = ?');
      values.push(input.status);
    }
    if (updates.length > 0) {
      updates.push('updated_at = ?');
      values.push(now);
      values.push(params.memberId);
      db.prepare(`UPDATE organization_members SET ${updates.join(', ')} WHERE id = ?`).run(...values);
      auditLog(user.organization_id, user.id, 'organization_member', params.memberId, 'update', member, input);
    }

    return { success: true, message: 'Member updated' };
  });

  // Remove member
  app.delete('/api/organizations/members/:memberId', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireRole(sessionId, ['admin']);
    const params = z.object({ memberId: z.string().uuid() }).parse(request.params);
    const db = getDatabase();

    const member = db.prepare('SELECT * FROM organization_members WHERE id = ? AND organization_id = ?')
      .get(params.memberId, user.organization_id) as { id: string; user_id: string; role: string } | undefined;

    if (!member) {
      return reply.code(404).send({ success: false, error: 'Member not found' });
    }

    // Prevent removing the last admin
    if (member.role === 'admin') {
      const adminCount = db.prepare(`
        SELECT COUNT(*) as count FROM organization_members WHERE organization_id = ? AND role = 'admin' AND status = 'active'
      `).get(user.organization_id) as { count: number };

      if (adminCount.count <= 1) {
        return reply.code(400).send({ success: false, error: 'Cannot remove the last admin' });
      }
    }

    // Prevent self-removal
    if (member.user_id === user.id) {
      return reply.code(400).send({ success: false, error: 'Cannot remove yourself' });
    }

    db.prepare('DELETE FROM organization_members WHERE id = ?').run(params.memberId);
    auditLog(user.organization_id, user.id, 'organization_member', params.memberId, 'remove', member, null);

    return { success: true, message: 'Member removed' };
  });
}