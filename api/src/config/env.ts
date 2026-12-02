import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  MONGODB_DB_NAME: z.string().min(1).default('teknova_dev'),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  CORS_ALLOWED_ORIGINS: z.string().default('http://localhost:4200'),
  ALLOW_VERCEL_PREVIEW_CORS: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  MAX_ACTIVE_TICKETS_PER_TEAM: z.coerce.number().int().min(1).max(10).default(2),
  MAX_TAKEN_PER_SUPPORT: z.coerce.number().int().min(1).max(5).default(1),
  STUCK_TICKET_THRESHOLD_MINUTES: z.coerce.number().int().min(5).max(180).default(25),
  INITIAL_ADMIN_USERNAME: z.string().min(3).max(32).optional(),
  INITIAL_ADMIN_PASSWORD: z.string().min(8).optional()
});

export type AppEnv = z.infer<typeof envSchema>;

let cachedEnv: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cachedEnv) return cachedEnv;

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const formatted = parsed.error.flatten().fieldErrors;
    throw new Error(`Invalid environment configuration: ${JSON.stringify(formatted)}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

export function resetEnvCache(): void {
  cachedEnv = null;
}
