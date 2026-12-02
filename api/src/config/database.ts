import mongoose from 'mongoose';
import { getEnv } from './env.js';

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var __mongooseCache: MongooseCache | undefined;
}

const cache: MongooseCache = globalThis.__mongooseCache ?? {
  conn: null,
  promise: null
};

globalThis.__mongooseCache = cache;

export async function connectToDatabase(): Promise<typeof mongoose> {
  if (cache.conn && mongoose.connection.readyState === 1) {
    return cache.conn;
  }

  const env = getEnv();

  if (!cache.promise) {
    mongoose.set('sanitizeFilter', true);
    cache.promise = mongoose
      .connect(env.MONGODB_URI, {
        dbName: env.MONGODB_DB_NAME,
        maxPoolSize: 5,
        minPoolSize: 1,
        maxIdleTimeMS: 60000,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 30000,
        bufferCommands: false,
        autoIndex: env.NODE_ENV !== 'production'
      })
      .then((m) => {
        cache.conn = m;
        return m;
      })
      .catch((err: unknown) => {
        cache.promise = null;
        cache.conn = null;
        throw err;
      });
  }

  return cache.promise;
}

export function getDatabaseReadyState(): number {
  return mongoose.connection.readyState;
}
