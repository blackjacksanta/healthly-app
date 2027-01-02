import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import Fastify from 'fastify';
import { config } from './config.js';
import { closePool } from './lib/db.js';
import { runMigrations } from './lib/migrate.js';
import { aiRoutes } from './routes/ai.js';
import { authRoutes } from './routes/auth.js';
import { foodRoutes } from './routes/foods.js';
import { healthRoutes } from './routes/health.js';
import { logRoutes } from './routes/logs.js';
import { mealLogRoutes } from './routes/mealLogs.js';
import { modeRoutes } from './routes/modes.js';
import { planRoutes, publicCatalogRoutes } from './routes/plans.js';
import { userRoutes } from './routes/user.js';
import { workoutSetRoutes } from './routes/workoutSets.js';

async function bootstrap() {
  const app = Fastify({
    logger: { level: config.isProduction ? 'info' : 'debug' },
    trustProxy: true,
    bodyLimit: 10 * 1024 * 1024,
  });

  // Automatically apply pending SQL migrations before accepting traffic
  if (process.env.AUTO_MIGRATE !== 'false') {
    await runMigrations();
  }

  await app.register(cors, {
    origin: config.corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-ai-api-key', 'x-ai-provider'],
  });

  await app.register(cookie);

  await app.register(healthRoutes);
  await app.register(publicCatalogRoutes);
  await app.register(foodRoutes);
  await app.register(aiRoutes);
  await app.register(authRoutes);
  await app.register(userRoutes);
  await app.register(modeRoutes);
  await app.register(planRoutes);
  await app.register(logRoutes);
  await app.register(mealLogRoutes);
  await app.register(workoutSetRoutes);

  app.setErrorHandler((error, request, reply) => {
    const errObj = error instanceof Error ? error : new Error(String(error));
    const statusCode =
      typeof (error as { statusCode?: number }).statusCode === 'number'
        ? (error as { statusCode: number }).statusCode
        : 500;
    app.log.error(
      {
        err: errObj.message,
        stack: config.isProduction ? undefined : errObj.stack,
        statusCode,
        method: request.method,
        url: request.url,
        userId: request.authUser?.id ?? null,
      },
      'Unhandled API error',
    );
    reply.status(statusCode).send({
      error: statusCode >= 500 ? 'Internal Server Error' : 'Request Error',
      message: statusCode >= 500 ? 'An unexpected error occurred.' : errObj.message,
      statusCode,
    });
  });

  const shutdown = async () => {
    app.log.info('Shutting down API server...');
    await app.close();
    await closePool();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  await app.listen({ port: config.port, host: '0.0.0.0' });
  app.log.info(`PuenKhumKal API listening on http://0.0.0.0:${config.port}`);
}

bootstrap().catch((err) => {
  console.error('Failed to start API server:', err);
  process.exit(1);
});
