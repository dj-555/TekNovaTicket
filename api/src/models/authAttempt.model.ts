import mongoose, { Schema, type Document } from 'mongoose';

export interface AuthAttemptDoc extends Document {
  key: string;
  count: number;
  expiresAt: Date;
}

const authAttemptSchema = new Schema<AuthAttemptDoc>(
  {
    key: { type: String, required: true, unique: true },
    count: { type: Number, required: true, default: 1 },
    expiresAt: { type: Date, required: true }
  },
  {
    collection: 'auth_attempts'
  }
);

authAttemptSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, name: 'idx_auth_ttl' });

export const AuthAttemptModel =
  (mongoose.models.AuthAttempt as mongoose.Model<AuthAttemptDoc> | undefined) ??
  mongoose.model<AuthAttemptDoc>('AuthAttempt', authAttemptSchema);
