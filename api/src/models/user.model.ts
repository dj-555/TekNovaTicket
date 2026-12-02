import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type UserRole = 'ADMIN' | 'SUPPORT' | 'TEAM';

export interface TeamProfile {
  teamCode?: string;
  defaultEmplacement?: string;
}

export interface SupportProfile {
  specialties: string[];
}

export interface UserDoc extends Document {
  _id: Types.ObjectId;
  username: string;
  displayName: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  teamProfile: TeamProfile | null;
  supportProfile: SupportProfile | null;
  tokenVersion: number;
  lastLoginAt: Date | null;
  createdBy: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const teamProfileSchema = new Schema<TeamProfile>(
  {
    teamCode: { type: String, trim: true, maxlength: 20 },
    defaultEmplacement: { type: String, trim: true, maxlength: 120 }
  },
  { _id: false }
);

const supportProfileSchema = new Schema<SupportProfile>(
  {
    specialties: {
      type: [String],
      default: [],
      validate: {
        validator: (arr: string[]) => arr.length <= 8 && arr.every((s) => s.length <= 30),
        message: 'Maximum 8 specialties, each <= 30 characters'
      }
    }
  },
  { _id: false }
);

const userSchema = new Schema<UserDoc>(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: /^[a-z0-9_-]{3,32}$/
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80
    },
    passwordHash: {
      type: String,
      required: true,
      select: false
    },
    role: {
      type: String,
      required: true,
      enum: ['ADMIN', 'SUPPORT', 'TEAM']
    },
    isActive: {
      type: Boolean,
      required: true,
      default: true
    },
    teamProfile: {
      type: teamProfileSchema,
      default: null
    },
    supportProfile: {
      type: supportProfileSchema,
      default: null
    },
    tokenVersion: {
      type: Number,
      required: true,
      default: 0,
      min: 0
    },
    lastLoginAt: {
      type: Date,
      default: null
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  {
    timestamps: true,
    collection: 'users'
  }
);

userSchema.index({ role: 1, isActive: 1, createdAt: -1 }, { name: 'idx_users_role_active' });

export const UserModel =
  (mongoose.models.User as mongoose.Model<UserDoc> | undefined) ??
  mongoose.model<UserDoc>('User', userSchema);
