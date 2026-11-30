import bcrypt from 'bcryptjs';
import { generateId } from '../../shared/utils.js';
import { getDatabase } from '../db/database.js';
import type { AuthUser, SessionData, UserRole } from '../../shared/types.js';

export class HttpError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'HttpError';
  }
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function createSession(user: AuthUser): string {
  const sessionId = generateId();
  const db = getDatabase();
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  db.prepare(`
    INSERT INTO sessions (id, user_id, organization_id, data, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?, datetime('now'))
  `).run(sessionId, user.id, user.organization_id, JSON.stringify({ user }), expiresAt);

  return sessionId;
}

export function getSession(sessionId: string): SessionData | null {
  const db = getDatabase();
  const row = db.prepare(`
    SELECT data, expires_at FROM sessions WHERE id = ?
  `).get(sessionId) as { data: string; expires_at: string } | undefined;

  if (!row) return null;

  const expiresMs = Date.parse(row.expires_at);
  if (Number.isNaN(expiresMs) || expiresMs <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(sessionId);
    return null;
  }

  try {
    return JSON.parse(row.data) as SessionData;
  } catch {
    return null;
  }
}

export function deleteSession(sessionId: string): void {
  const db = getDatabase();
  db.prepare('DELETE FROM sessions WHERE id = ?').run(sessionId);
}

export function getUserByEmail(email: string): { id: string; name: string; email: string; password_hash: string } | null {
  const db = getDatabase();
  const row = db.prepare('SELECT id, name, email, password_hash FROM users WHERE email = ?').get(email) as
    | { id: string; name: string; email: string; password_hash: string }
    | undefined;
  return row ?? null;
}

export function getUserMemberships(userId: string): Array<{ organization_id: string; role: string; status: string }> {
  const db = getDatabase();
  return db.prepare(`
    SELECT organization_id, role, status FROM organization_members WHERE user_id = ? AND status = 'active'
  `).all(userId) as Array<{ organization_id: string; role: string; status: string }>;
}

export function getOrganizationMembership(userId: string, organizationId: string): { role: string; status: string } | null {
  const db = getDatabase();
  const row = db.prepare(`
    SELECT role, status FROM organization_members WHERE user_id = ? AND organization_id = ?
  `).get(userId, organizationId) as { role: string; status: string } | undefined;
  return row ?? null;
}

export function verifyOrganizationAccess(userId: string, organizationId: string): boolean {
  const membership = getOrganizationMembership(userId, organizationId);
  return membership?.status === 'active';
}

export function requireAuth(sessionId: string | undefined): AuthUser {
  if (!sessionId) {
    throw new HttpError(401, 'Authentication required');
  }
  const session = getSession(sessionId);
  if (!session?.user) {
    throw new HttpError(401, 'Invalid or expired session');
  }
  return session.user;
}

export function requireOrgAccess(sessionId: string | undefined, organizationId?: string): AuthUser {
  const user = requireAuth(sessionId);
  const targetOrgId = organizationId && organizationId.trim().length > 0 ? organizationId : user.organization_id;

  if (!targetOrgId || user.organization_id !== targetOrgId) {
    throw new HttpError(403, 'Access denied: not a member of this organization');
  }

  const membership = getOrganizationMembership(user.id, targetOrgId);
  if (!membership || membership.status !== 'active') {
    throw new HttpError(403, 'Access denied: membership not active');
  }

  return {
    ...user,
    organization_id: targetOrgId,
    role: membership.role as UserRole,
  };
}

export function requireRole(
  sessionId: string | undefined,
  organizationIdOrRoles: string | string[],
  maybeRoles?: string[]
): AuthUser {
  const organizationId = Array.isArray(organizationIdOrRoles) ? undefined : organizationIdOrRoles;
  const allowedRoles = Array.isArray(organizationIdOrRoles) ? organizationIdOrRoles : (maybeRoles ?? []);
  const user = requireOrgAccess(sessionId, organizationId);
  if (!allowedRoles.includes(user.role)) {
    throw new HttpError(403, `Access denied: requires one of roles: ${allowedRoles.join(', ')}`);
  }
  return user;
}
