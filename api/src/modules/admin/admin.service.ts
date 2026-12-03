import bcrypt from 'bcryptjs';
import { getEnv } from '../../config/env.js';
import { TicketModel } from '../../models/ticket.model.js';
import { TicketEventModel } from '../../models/ticketEvent.model.js';
import { UserModel, type UserRole } from '../../models/user.model.js';
import { ConflictError, NotFoundError } from '../../shared/errors.js';
import { toUserPublicDto } from '../auth/auth.service.js';
import type {
  CreateUserInput,
  ForceReleaseInput,
  ListAdminTicketsQuery,
  ListUsersQuery,
  UpdateUserInput
} from './admin.schemas.js';

const BCRYPT_ROUNDS = 12;

export async function listUsers(query: ListUsersQuery) {
  const filter: Record<string, unknown> = {};
  if (query.role) filter.role = query.role;
  if (typeof query.isActive === 'boolean') filter.isActive = query.isActive;
  if (query.q) {
    const regex = new RegExp(query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ username: regex }, { displayName: regex }];
  }

  const users = await UserModel.find(filter).sort({ createdAt: -1 }).lean();
  return users.map(toUserPublicDto);
}

export async function createUser(input: CreateUserInput, adminId: string) {
  const existing = await UserModel.findOne({ username: input.username }).lean();
  if (existing) {
    throw new ConflictError(
      'USERNAME_ALREADY_EXISTS',
      `Username "${input.username}" is already taken`
    );
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

  const created = await UserModel.create({
    username: input.username,
    displayName: input.displayName,
    passwordHash,
    role: input.role,
    isActive: true,
    teamProfile: input.role === 'TEAM' ? (input.teamProfile ?? {}) : null,
    supportProfile:
      input.role === 'SUPPORT' ? (input.supportProfile ?? { specialties: [] }) : null,
    tokenVersion: 0,
    createdBy: adminId
  });

  return toUserPublicDto(created);
}

export async function getUserById(userId: string) {
  const user = await UserModel.findById(userId).lean();
  if (!user) {
    throw new NotFoundError('User not found', { userId });
  }
  return toUserPublicDto(user);
}

export async function updateUser(userId: string, input: UpdateUserInput) {
  const existing = await UserModel.findById(userId);
  if (!existing) {
    throw new NotFoundError('User not found', { userId });
  }

  let shouldRevokeTokens = false;

  if (input.displayName !== undefined) {
    existing.displayName = input.displayName;
  }

  if (input.password !== undefined) {
    existing.passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    shouldRevokeTokens = true;
  }

  if (input.isActive !== undefined) {
    if (existing.isActive && !input.isActive) {
      shouldRevokeTokens = true;
    }
    existing.isActive = input.isActive;
  }

  if (input.teamProfile !== undefined && existing.role === 'TEAM') {
    existing.teamProfile = input.teamProfile;
  }

  if (input.supportProfile !== undefined && existing.role === 'SUPPORT') {
    existing.supportProfile = input.supportProfile;
  }

  if (shouldRevokeTokens) {
    existing.tokenVersion += 1;
  }

  await existing.save();
  return toUserPublicDto(existing);
}

export async function getAdminStats() {
  const env = getEnv();
  const now = new Date();
  const stuckCutoff = new Date(
    now.getTime() - env.STUCK_TICKET_THRESHOLD_MINUTES * 60 * 1000
  );

  const [
    statusCounts,
    pendingPriorityCounts,
    slaStats,
    activeSupportAccounts,
    busyMentorIds,
    stuckDocs
  ] = await Promise.all([
    TicketModel.aggregate<{ _id: string; count: number }>([
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]),
    TicketModel.aggregate<{ _id: string; count: number }>([
      { $match: { status: 'PENDING' } },
      { $group: { _id: '$priority', count: { $sum: 1 } } }
    ]),
    TicketModel.aggregate<{
      _id: null;
      avgWaitMs: number | null;
      avgResMs: number | null;
    }>([
      {
        $group: {
          _id: null,
          avgWaitMs: {
            $avg: {
              $cond: [
                { $and: [{ $gt: ['$takenAt', new Date(0)] }, { $gt: ['$createdAt', new Date(0)] }] },
                { $subtract: ['$takenAt', '$createdAt'] },
                null
              ]
            }
          },
          avgResMs: {
            $avg: {
              $cond: [
                { $and: [{ $gt: ['$finishedAt', new Date(0)] }, { $gt: ['$takenAt', new Date(0)] }] },
                { $subtract: ['$finishedAt', '$takenAt'] },
                null
              ]
            }
          }
        }
      }
    ]),
    UserModel.countDocuments({ role: 'SUPPORT', isActive: true }),
    TicketModel.distinct('takenBy', {
      status: { $in: ['TAKEN', 'IN_PROGRESS'] },
      takenBy: { $ne: null }
    }),
    TicketModel.find({
      status: { $in: ['TAKEN', 'IN_PROGRESS'] },
      takenAt: { $lte: stuckCutoff }
    })
      .sort({ takenAt: 1 })
      .lean()
  ]);

  const oldestPending = await TicketModel.findOne({ status: 'PENDING' })
    .sort({ createdAt: 1 })
    .select('createdAt')
    .lean();

  const countMap = new Map(statusCounts.map((s) => [s._id, s.count]));
  const prioMap = new Map(pendingPriorityCounts.map((p) => [p._id, p.count]));

  const currentlyBusyCount = busyMentorIds.length;
  const availableCount = Math.max(0, activeSupportAccounts - currentlyBusyCount);

  return {
    counts: {
      pending: countMap.get('PENDING') ?? 0,
      taken: (countMap.get('TAKEN') ?? 0) + (countMap.get('IN_PROGRESS') ?? 0),
      finished: countMap.get('FINISHED') ?? 0,
      canceled: countMap.get('CANCELED') ?? 0,
      byPriorityPending: {
        URGENT: prioMap.get('URGENT') ?? 0,
        MEDIUM: prioMap.get('MEDIUM') ?? 0,
        NORMAL: prioMap.get('NORMAL') ?? 0
      }
    },
    sla: {
      avgWaitTimeSeconds: Math.round((slaStats[0]?.avgWaitMs ?? 0) / 1000),
      oldestPendingSeconds: oldestPending
        ? Math.max(0, Math.round((now.getTime() - oldestPending.createdAt.getTime()) / 1000))
        : 0,
      avgResolutionTimeSeconds: Math.round((slaStats[0]?.avgResMs ?? 0) / 1000)
    },
    supportAgents: {
      totalActiveAccounts: activeSupportAccounts,
      currentlyBusyCount,
      availableCount
    },
    stuckTickets: stuckDocs.map((t) => ({
      _id: t._id.toString(),
      ticketNumber: t.ticketNumber,
      teamDisplayName: t.teamSnapshot.displayName,
      emplacement: t.emplacement,
      takenByDisplayName: t.takenBySnapshot?.displayName ?? 'Unknown Mentor',
      takenAt: t.takenAt,
      takenDurationSeconds: t.takenAt
        ? Math.max(0, Math.round((now.getTime() - t.takenAt.getTime()) / 1000))
        : 0
    }))
  };
}

export async function listAllTicketsForAdmin(query: ListAdminTicketsQuery) {
  const filter: Record<string, unknown> = {};
  if (query.status) filter.status = query.status;
  if (query.priority) filter.priority = query.priority;

  const sortOrder = query.status === 'PENDING' ? { createdAt: 1 as const } : { createdAt: -1 as const };

  return TicketModel.find(filter).sort(sortOrder).limit(query.limit).lean();
}

export async function forceReleaseTicketByAdmin(
  ticketId: string,
  adminId: string,
  adminRole: UserRole,
  input: ForceReleaseInput
) {
  const updated = await TicketModel.findOneAndUpdate(
    { _id: ticketId, status: { $in: ['TAKEN', 'IN_PROGRESS'] } },
    {
      $set: {
        status: 'PENDING',
        takenBy: null,
        takenBySnapshot: null,
        takenAt: null,
        inProgressAt: null
      },
      $inc: { releaseCount: 1 }
    },
    { new: true }
  ).lean();

  if (!updated) {
    const existing = await TicketModel.findById(ticketId).lean();
    if (!existing) {
      throw new NotFoundError('Ticket not found', { ticketId });
    }
    throw new ConflictError('TICKET_NOT_TAKEN', `Ticket #${existing.ticketNumber} is currently ${existing.status}`, {
      ticketId,
      currentStatus: existing.status
    });
  }

  await TicketEventModel.create({
    ticketId: updated._id,
    actorId: adminId,
    actorRole: adminRole,
    action: 'ADMIN_FORCE_RELEASED',
    fromStatus: 'TAKEN',
    toStatus: 'PENDING',
    metadata: input.reason ? { reason: input.reason } : undefined
  });

  return updated;
}
