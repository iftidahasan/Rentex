import Fastify, { FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import { fileURLToPath } from 'url';
import fs from 'fs';
import path from 'path';
import { ZodError } from 'zod';
import { runMigrations } from './db/database.js';
import { authRoutes } from './routes/auth.js';
import { organizationRoutes } from './routes/organizations.js';
import { propertyRoutes } from './routes/properties.js';
import { tenantRoutes } from './routes/tenants.js';
import { rentalRoutes } from './routes/rental.js';
import { reportRoutes } from './routes/reports.js';
import { reminderRoutes } from './routes/reminders.js';
import { HttpError } from './utils/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function resolveCookieSecret(): string {
  if (process.env.NODE_ENV === 'production') {
    if (!process.env.COOKIE_SECRET) {
      throw new Error('COOKIE_SECRET environment variable must be set when NODE_ENV=production');
    }
    return process.env.COOKIE_SECRET;
  }
  return process.env.COOKIE_SECRET || 'rentex-cookie-secret-change-in-production';
}

export async function createApp(): Promise<FastifyInstance> {
  const cookieSecret = resolveCookieSecret();

  const app = Fastify({
    logger: process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test' && !process.env.VITEST,
  });

  await app.register(cors, {
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  });

  await app.register(cookie, {
    secret: cookieSecret,
    parseOptions: {},
  });

  app.get('/health', async () => ({ status: 'ok', timestamp: new Date().toISOString() }));

  await app.register(authRoutes);
  await app.register(organizationRoutes);
  await app.register(propertyRoutes);
  await app.register(tenantRoutes);
  await app.register(rentalRoutes);
  await app.register(reportRoutes);
  await app.register(reminderRoutes);

  if (process.env.NODE_ENV === 'production') {
    const { default: fastifyStatic } = await import('@fastify/static');
    const candidateFromTs = path.join(__dirname, '../../dist/client');
    const candidateFromDist = path.join(__dirname, '../../../dist/client');
    const clientRoot = fs.existsSync(candidateFromTs) ? candidateFromTs : candidateFromDist;

    await app.register(fastifyStatic, {
      root: clientRoot,
      prefix: '/',
    });

    app.setNotFoundHandler(async (request, reply) => {
      if (request.raw.url?.startsWith('/api/')) {
        return reply.code(404).send({ success: false, error: 'Not found' });
      }
      return reply.sendFile('index.html');
    });
  }

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof HttpError) {
      return reply.code(error.statusCode).send({
        success: false,
        error: error.message,
      });
    }

    if (error instanceof ZodError) {
      const first = error.errors[0];
      return reply.code(400).send({
        success: false,
        error: first ? `${first.path.join('.') || 'input'}: ${first.message}` : 'Validation error',
      });
    }

    app.log.error(error);
    const statusCode = error.validation ? 400 : error.statusCode || 500;
    reply.code(statusCode).send({
      success: false,
      error: error.message || 'Internal server error',
    });
  });

  return app;
}

const isTestEnv = process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);

if (!isTestEnv) {
  resolveCookieSecret();
  const PORT = parseInt(process.env.PORT || '3000', 10);
  const HOST = process.env.HOST || '0.0.0.0';

  runMigrations();
  const app = await createApp();
  try {
    await app.listen({ port: PORT, host: HOST });
    console.log(`Server running at http://${HOST}:${PORT}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}
