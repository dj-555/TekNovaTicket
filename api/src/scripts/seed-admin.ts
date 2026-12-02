import bcrypt from 'bcryptjs';
import { connectToDatabase } from '../config/database.js';
import { getEnv } from '../config/env.js';
import { UserModel } from '../models/user.model.js';
import { logger } from '../shared/logger.js';

async function seedAdmin(): Promise<void> {
  const env = getEnv();
  const username = (env.INITIAL_ADMIN_USERNAME ?? 'admin').toLowerCase().trim();
  const password = env.INITIAL_ADMIN_PASSWORD;

  if (!password) {
    throw new Error('INITIAL_ADMIN_PASSWORD must be set in environment to run seed:admin');
  }

  await connectToDatabase();

  const existing = await UserModel.findOne({ username }).lean();
  if (existing) {
    logger.info({ username }, 'Admin user already exists; skipping seed');
    process.exit(0);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await UserModel.create({
    username,
    displayName: 'Nuit 2027 Operations Admin',
    passwordHash,
    role: 'ADMIN',
    isActive: true,
    teamProfile: null,
    supportProfile: null,
    tokenVersion: 0,
    createdBy: null
  });

  logger.info({ username }, 'Initial ADMIN user created successfully');
  process.exit(0);
}

seedAdmin().catch((err: unknown) => {
  logger.error({ err }, 'Failed to seed initial admin');
  process.exit(1);
});
