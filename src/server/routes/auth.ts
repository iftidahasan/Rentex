import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { getDatabase } from '../db/database.js';
import { generateId, getCurrentDateTimeInDhaka } from '../../shared/utils.js';
import { hashPassword, verifyPassword, createSession, getSession, deleteSession, requireAuth } from '../utils/auth.js';
import { userRegistrationSchema, loginSchema } from '../utils/validation.js';

const cookieOptions = {
  httpOnly: true,
  secure: process.env.COOKIE_SECURE === 'true',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 30 * 24 * 60 * 60, // 30 days
};

export async function authRoutes(app: FastifyInstance) {
  // Register new user and organization
  app.post('/api/auth/register', async (request, reply) => {
    const input = userRegistrationSchema.parse(request.body);
    const db = getDatabase();
    const now = getCurrentDateTimeInDhaka();

    // Check if email already exists
    const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get(input.email);
    if (existingUser) {
      return reply.code(400).send({ success: false, error: 'Email already registered' });
    }

    const passwordHash = await hashPassword(input.password);

    return db.transaction(() => {
      const userId = generateId();
      const orgId = generateId();
      const memberId = generateId();
      const ownerId = generateId();

      // Create user
      db.prepare(`
        INSERT INTO users (id, name, email, phone, password_hash, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(userId, input.name, input.email, input.phone || null, passwordHash, now, now);

      // Create organization
      db.prepare(`
        INSERT INTO organizations (id, name, type, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?)
      `).run(orgId, input.organizationName, input.organizationType, now, now);

      // Create membership
      db.prepare(`
        INSERT INTO organization_members (id, organization_id, user_id, role, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(memberId, orgId, userId, 'admin', 'active', now, now);

      // Create default owner (the user themselves for individual landlord)
      if (input.organizationType === 'individual_landlord') {
        db.prepare(`
          INSERT INTO property_owners (id, organization_id, name, phone, email, notes, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(ownerId, orgId, input.name, input.phone || '', input.email, 'Primary owner', now, now);
      }

      // Create session
      const sessionId = createSession({
        id: userId,
        name: input.name,
        email: input.email,
        organization_id: orgId,
        role: 'admin',
      });

      reply.setCookie('session', sessionId, cookieOptions);

      return {
        success: true,
        data: {
          user: { id: userId, name: input.name, email: input.email },
          organization: { id: orgId, name: input.organizationName, type: input.organizationType },
        },
      };
    })();
  });

  // Login
  app.post('/api/auth/login', async (request, reply) => {
    const input = loginSchema.parse(request.body);
    const db = getDatabase();

    const user = db.prepare(`
      SELECT u.id, u.name, u.email, u.password_hash, om.organization_id, om.role
      FROM users u
      JOIN organization_members om ON u.id = om.user_id
      WHERE u.email = ? AND om.status = 'active'
    `).get(input.email) as { id: string; name: string; email: string; password_hash: string; organization_id: string; role: string } | undefined;

    if (!user || !(await verifyPassword(input.password, user.password_hash))) {
      return reply.code(401).send({ success: false, error: 'Invalid email or password' });
    }

    const sessionId = createSession({
      id: user.id,
      name: user.name,
      email: user.email,
      organization_id: user.organization_id,
      role: user.role as any,
    });

    reply.setCookie('session', sessionId, cookieOptions);

    return {
      success: true,
      data: {
        user: { id: user.id, name: user.name, email: user.email, role: user.role },
        organizationId: user.organization_id,
      },
    };
  });

  // Logout
  app.post('/api/auth/logout', async (request, reply) => {
    const sessionId = request.cookies.session;
    if (sessionId) {
      deleteSession(sessionId);
    }
    reply.clearCookie('session', { path: '/' });
    return { success: true, message: 'Logged out successfully' };
  });

  // Get current user
  app.get('/api/auth/me', async (request, reply) => {
    const sessionId = request.cookies.session;
    try {
      const user = requireAuth(sessionId);
      return { success: true, data: { user } };
    } catch {
      return reply.code(401).send({ success: false, error: 'Not authenticated' });
    }
  });

  // Get user's organizations
  app.get('/api/auth/organizations', async (request, reply) => {
    const sessionId = request.cookies.session;
    const user = requireAuth(sessionId);
    const db = getDatabase();

    const orgs = db.prepare(`
      SELECT o.id, o.name, o.type, om.role
      FROM organizations o
      JOIN organization_members om ON o.id = om.organization_id
      WHERE om.user_id = ? AND om.status = 'active'
    `).all(user.id) as Array<{ id: string; name: string; type: string; role: string }>;

    return { success: true, data: { organizations: orgs } };
  });

  // Switch organization
  app.post('/api/auth/switch-organization', async (request, reply) => {
    const schema = z.object({ organizationId: z.string().uuid() });
    const input = schema.parse(request.body);
    const sessionId = request.cookies.session;
    const user = requireAuth(sessionId);
    const db = getDatabase();

    const membership = db.prepare(`
      SELECT role FROM organization_members WHERE user_id = ? AND organization_id = ? AND status = 'active'
    `).get(user.id, input.organizationId) as { role: string } | undefined;

    if (!membership) {
      return reply.code(403).send({ success: false, error: 'Not a member of this organization' });
    }

    // Create new session with new organization
    const newSessionId = createSession({
      id: user.id,
      name: user.name,
      email: user.email,
      organization_id: input.organizationId,
      role: membership.role as any,
    });

    // Delete old session
    if (sessionId) {
      deleteSession(sessionId);
    }

    reply.setCookie('session', newSessionId, cookieOptions);

    return { success: true, data: { organizationId: input.organizationId, role: membership.role } };
  });
}