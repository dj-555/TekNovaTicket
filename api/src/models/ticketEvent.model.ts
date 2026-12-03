import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { TicketStatus } from './ticket.model.js';
import type { UserRole } from './user.model.js';

export type TicketEventAction =
  | 'CREATED'
  | 'UPDATED'
  | 'TAKEN'
  | 'STARTED_FIX'
  | 'RELEASED'
  | 'FINISHED'
  | 'CANCELED'
  | 'ADMIN_FORCE_RELEASED';

export interface TicketEventDoc extends Document {
  _id: Types.ObjectId;
  ticketId: Types.ObjectId;
  actorId: Types.ObjectId;
  actorRole: UserRole;
  action: TicketEventAction;
  fromStatus: TicketStatus | null;
  toStatus: TicketStatus;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const ticketEventSchema = new Schema<TicketEventDoc>(
  {
    ticketId: {
      type: Schema.Types.ObjectId,
      ref: 'Ticket',
      required: true
    },
    actorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    actorRole: {
      type: String,
      required: true,
      enum: ['ADMIN', 'SUPPORT', 'TEAM']
    },
    action: {
      type: String,
      required: true,
      enum: [
        'CREATED',
        'UPDATED',
        'TAKEN',
        'STARTED_FIX',
        'RELEASED',
        'FINISHED',
        'CANCELED',
        'ADMIN_FORCE_RELEASED'
      ]
    },
    fromStatus: {
      type: String,
      enum: ['PENDING', 'TAKEN', 'IN_PROGRESS', 'FINISHED', 'CANCELED', null],
      default: null
    },
    toStatus: {
      type: String,
      required: true,
      enum: ['PENDING', 'TAKEN', 'IN_PROGRESS', 'FINISHED', 'CANCELED']
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: undefined
    }
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'ticket_events'
  }
);

ticketEventSchema.index({ ticketId: 1, createdAt: 1 }, { name: 'idx_events_ticket_time' });

export const TicketEventModel =
  (mongoose.models.TicketEvent as mongoose.Model<TicketEventDoc> | undefined) ??
  mongoose.model<TicketEventDoc>('TicketEvent', ticketEventSchema);
