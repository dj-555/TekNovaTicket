import { createApp } from './app.js';
import { connectToDatabase } from './config/database.js';
import { getEnv } from './config/env.js';
import { logger } from './shared/logger.js';

async function bootstrap() {
  const env = getEnv();
  await connectToDatabase();

  const app = createApp();
  app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, db: env.MONGODB_DB_NAME }, 'TekNovaTicket API listening');
  });
}

bootstrap().catch((err: unknown) => {
  logger.error({ err }, 'Failed to start local API server');
  process.exit(1);
});
