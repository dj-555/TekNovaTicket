import express from 'express';
import * as helmetNs from 'helmet';
import { getDatabaseReadyState } from './config/database.js';
import { createCorsMiddleware } from './middlewares/corsConfig.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { requestIdMiddleware } from './middlewares/requestId.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { ticketsRouter } from './modules/tickets/tickets.routes.js';
import { NotFoundError } from './shared/errors.js';
import { sendSuccess } from './shared/response.js';

type HelmetFn = (options?: {
  crossOriginResourcePolicy?: { policy: 'same-origin' | 'same-site' | 'cross-origin' };
}) => express.RequestHandler;

const helmetFactory: HelmetFn =
  typeof (helmetNs as unknown as { default?: unknown }).default === 'function'
    ? ((helmetNs as unknown as { default: HelmetFn }).default)
    : (helmetNs as unknown as HelmetFn);

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.set('etag', false);
  app.use(requestIdMiddleware);
  app.use(
    helmetFactory({
      crossOriginResourcePolicy: { policy: 'cross-origin' }
    })
  );
  app.use(createCorsMiddleware());
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (req, res) => {
    const readyState = getDatabaseReadyState();
    sendSuccess(
      res,
      200,
      {
        status: 'ok',
        dbConnected: readyState === 1,
        uptimeSeconds: Math.floor(process.uptime())
      },
      req
    );
  });

  app.use('/api/auth', authRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/tickets', ticketsRouter);

  app.use((_req, _res, next) => {
    next(new NotFoundError('API endpoint not found'));
  });

  app.use(errorHandler);

  return app;
}
