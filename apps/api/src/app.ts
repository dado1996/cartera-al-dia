import Fastify from 'fastify';
import { healthRoutes } from './modules/health/health.routes.js';

export function buildApp() {
  const app = Fastify({
    logger:
      process.env.NODE_ENV === 'test'
        ? false
        : {
            level: process.env.LOG_LEVEL ?? 'info',
          },
  });

  app.register(healthRoutes);

  return app;
}
