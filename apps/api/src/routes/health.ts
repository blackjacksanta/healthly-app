import type { FastifyInstance } from 'fastify';
import { pingDatabase } from '../lib/db.js';

export async function healthRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/health', async (_request, reply) => {
    const dbOk = await pingDatabase();
    return reply.status(200).send({
      status: dbOk ? 'ok' : 'degraded',
      database: dbOk ? 'connected' : 'unavailable',
      timestamp: new Date().toISOString(),
    });
  });
}
