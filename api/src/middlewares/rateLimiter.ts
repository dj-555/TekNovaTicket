import { AuthAttemptModel } from '../models/authAttempt.model.js';
import { RateLimitError } from '../shared/errors.js';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 10;

export function buildAttemptKey(ip: string, username: string): string {
  return `${ip.trim()}:${username.toLowerCase().trim()}`;
}

export async function assertLoginNotRateLimited(key: string): Promise<void> {
  const existing = await AuthAttemptModel.findOne({ key }).lean();
  if (existing && existing.count >= MAX_FAILED_ATTEMPTS && existing.expiresAt > new Date()) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((existing.expiresAt.getTime() - Date.now()) / 1000)
    );
    throw new RateLimitError(retryAfterSeconds);
  }
}

export async function recordFailedLoginAttempt(key: string): Promise<void> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + WINDOW_MS);

  const existing = await AuthAttemptModel.findOne({ key }).lean();
  if (!existing || existing.expiresAt <= now) {
    await AuthAttemptModel.findOneAndUpdate(
      { key },
      { $set: { count: 1, expiresAt } },
      { upsert: true }
    );
    return;
  }

  await AuthAttemptModel.updateOne({ key }, { $inc: { count: 1 } });
}

export async function clearLoginAttempts(key: string): Promise<void> {
  await AuthAttemptModel.deleteOne({ key });
}
