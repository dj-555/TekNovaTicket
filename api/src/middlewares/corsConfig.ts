import cors, { type CorsOptions } from 'cors';
import { getEnv } from '../config/env.js';

const VERCEL_PREVIEW_PATTERN = /^https:\/\/(teknova-ticket-web|tek-nova-support)-[a-z0-9-]+(?:-[a-z0-9-]+)*\.vercel\.app$/;

const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:4200',
  'https://tek-nova-support.vercel.app'
];

export function createCorsMiddleware() {
  const env = getEnv();
  const configuredOrigins = env.CORS_ALLOWED_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const allowedOrigins = Array.from(new Set([...DEFAULT_ALLOWED_ORIGINS, ...configuredOrigins]));

  const options: CorsOptions = {
    origin: (requestOrigin, callback) => {
      // Allow same-origin / server-to-server / curl / Supertest requests without Origin header
      if (!requestOrigin) {
        callback(null, true);
        return;
      }

      if (allowedOrigins.includes(requestOrigin)) {
        callback(null, true);
        return;
      }

      if (env.ALLOW_VERCEL_PREVIEW_CORS && VERCEL_PREVIEW_PATTERN.test(requestOrigin)) {
        callback(null, true);
        return;
      }

      callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'If-None-Match', 'X-Request-Id'],
    exposedHeaders: ['ETag', 'X-Request-Id', 'Retry-After'],
    maxAge: 86400
  };

  return cors(options);
}
