import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type TicketPriority = 'URGENT' | 'MEDIUM' | 'NORMAL';
export type TicketStatus = 'PENDING' | 'TAKEN' | 'IN_PROGRESS' | 'FINISHED' | 'CANCELED';

export interface TeamSnapshot {
  username: string;
  displayName: string;
  teamCode?: string;
}

export interface TakenBySnapshot {
  _id: Types.ObjectId;
  displayName: string;
}

export interface TicketDoc extends Document {
  _id: Types.ObjectId;
  ticketNumber: number;
  teamId: Types.ObjectId;
  teamSnapshot: TeamSnapshot;
  priority: TicketPriority;
  status: TicketStatus;
  emplacement: string;
  note: string;
  takenBy: Types.ObjectId | null;
  takenBySnapshot: TakenBySnapshot | null;
  resolutionNote: string | null;
  releaseCount: number;
  createdAt: Date;
  updatedAt: Date;
  takenAt: Date | null;
  inProgressAt: Date | null;
  finishedAt: Date | null;
  canceledAt: Date | null;
}

const teamSnapshotSchema = new Schema<TeamSnapshot>(
  {
    username: { type: String, required: true },
    displayName: { type: String, required: true },
    teamCode: { type: String }
  },
  { _id: false }
);

const takenBySnapshotSchema = new Schema<TakenBySnapshot>(
  {
    _id: { type: Schema.Types.ObjectId, required: true },
    displayName: { type: String, required: true }
  },
  { _id: false }
);

const ticketSchema = new Schema<TicketDoc>(
  {
    ticketNumber: {
      type: Number,
      required: true,
      unique: true,
      min: 1001
    },
    teamId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true
    },
    teamSnapshot: {
      type: teamSnapshotSchema,
      required: true
    },
    priority: {
      type: String,
      required: true,
      enum: ['URGENT', 'MEDIUM', 'NORMAL'],
      default: 'NORMAL'
    },
    status: {
      type: String,
      required: true,
      enum: ['PENDING', 'TAKEN', 'IN_PROGRESS', 'FINISHED', 'CANCELED'],
      default: 'PENDING'
    },
    emplacement: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 120
    },
    note: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 1000
    },
    takenBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    takenBySnapshot: {
      type: takenBySnapshotSchema,
      default: null
    },
    resolutionNote: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null
    },
    releaseCount: {
      type: Number,
      required: true,
      default: 0,
      min: 0
    },
    takenAt: {
      type: Date,
      default: null
    },
    inProgressAt: {
      type: Date,
      default: null
    },
    finishedAt: {
      type: Date,
      default: null
    },
    canceledAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true,
    collection: 'tickets'
  }
);

// Enforce immutable FIFO creation timestamp
ticketSchema.path('createdAt').immutable(true);

// Compound ESR Indexes (Schema.md Section 5)
ticketSchema.index({ status: 1, createdAt: 1 }, { name: 'idx_queue_fifo' });
ticketSchema.index({ status: 1, priority: 1, createdAt: 1 }, { name: 'idx_queue_priority_fifo' });
ticketSchema.index({ teamId: 1, status: 1, createdAt: -1 }, { name: 'idx_team_tickets' });
ticketSchema.index({ takenBy: 1, status: 1, takenAt: -1 }, { name: 'idx_support_workload' });
ticketSchema.index({ status: 1, takenAt: 1 }, { name: 'idx_stuck_tickets' });

export const TicketModel =
  (mongoose.models.Ticket as mongoose.Model<TicketDoc> | undefined) ??
  mongoose.model<TicketDoc>('Ticket', ticketSchema);
