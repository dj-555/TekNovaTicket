import { getEnv } from '../../config/env.js';
import { getNextTicketNumber } from '../../models/counter.model.js';
import { TicketModel } from '../../models/ticket.model.js';
import { TicketEventModel } from '../../models/ticketEvent.model.js';
import type { AuthenticatedUser } from '../../types/express.d.ts';
import { ConflictError, ForbiddenError, NotFoundError } from '../../shared/errors.js';
import { buildWeakETag } from '../../shared/etag.js';
import type {
  CreateTicketInput,
  FinishTicketInput,
  ListTeamTicketsQuery,
  QueueQuery,
  ReleaseTicketInput,
  UpdatePendingTicketInput
} from './tickets.schemas.js';

export async function createTicket(input: CreateTicketInput, user: AuthenticatedUser) {
  const env = getEnv();

  const activeCount = await TicketModel.countDocuments({
    teamId: user.sub,
    status: { $in: ['PENDING', 'TAKEN', 'IN_PROGRESS'] }
  });

  if (activeCount >= env.MAX_ACTIVE_TICKETS_PER_TEAM) {
    throw new ConflictError(
      'ACTIVE_TICKET_LIMIT_REACHED',
      `Your team already has ${activeCount} active tickets (max ${env.MAX_ACTIVE_TICKETS_PER_TEAM}). Wait for resolution or cancel a pending ticket.`,
      { activeCount, maxAllowed: env.MAX_ACTIVE_TICKETS_PER_TEAM }
    );
  }

  const ticketNumber = await getNextTicketNumber();

  const created = await TicketModel.create({
    ticketNumber,
    teamId: user.sub,
    teamSnapshot: {
      username: user.username,
      displayName: user.displayName,
      ...(user.teamProfile?.teamCode ? { teamCode: user.teamProfile.teamCode } : {})
    },
    priority: input.priority,
    status: 'PENDING',
    emplacement: input.emplacement,
    note: input.note
  });

  await TicketEventModel.create({
    ticketId: created._id,
    actorId: user.sub,
    actorRole: user.role,
    action: 'CREATED',
    fromStatus: null,
    toStatus: 'PENDING'
  });

  const aheadCount = await TicketModel.countDocuments({
    status: 'PENDING',
    createdAt: { $lt: created.createdAt }
  });

  return {
    ...created.toObject(),
    queuePosition: aheadCount + 1
  };
}

export async function listTeamTickets(userId: string, query: ListTeamTicketsQuery) {
  const statusFilter: Record<string, unknown> = { teamId: userId };
  if (query.status === 'ACTIVE') {
    statusFilter.status = { $in: ['PENDING', 'TAKEN', 'IN_PROGRESS'] };
  } else if (query.status === 'HISTORY') {
    statusFilter.status = { $in: ['FINISHED', 'CANCELED'] };
  }

  const tickets = await TicketModel.find(statusFilter).sort({ createdAt: -1 }).lean();

  // Compute global FIFO queue positions for any PENDING tickets
  const pendingIds = tickets.filter((t) => t.status === 'PENDING').map((t) => t._id.toString());
  let globalPendingOrder: string[] = [];
  if (pendingIds.length > 0) {
    const allPending = await TicketModel.find({ status: 'PENDING' })
      .sort({ createdAt: 1 })
      .select('_id')
      .lean();
    globalPendingOrder = allPending.map((p) => p._id.toString());
  }

  const enriched = tickets.map((t) => {
    if (t.status === 'PENDING') {
      const idx = globalPendingOrder.indexOf(t._id.toString());
      return { ...t, queuePosition: idx >= 0 ? idx + 1 : null };
    }
    return { ...t, queuePosition: null };
  });

  const maxUpdatedAt = tickets.reduce(
    (max, t) => Math.max(max, new Date(t.updatedAt).getTime()),
    0
  );
  const etag = buildWeakETag([
    'team',
    userId,
    query.status,
    tickets.length,
    maxUpdatedAt,
    globalPendingOrder.length,
    globalPendingOrder[0] ?? ''
  ]);

  return { tickets: enriched, etag };
}

export async function getSupportQueue(userId: string, query: QueueQuery) {
  const pendingFilter: Record<string, unknown> = { status: 'PENDING' };
  if (query.priority) {
    pendingFilter.priority = query.priority;
  }

  const [myActiveTickets, queue, pendingPriorityCounts] = await Promise.all([
    TicketModel.find({ takenBy: userId, status: { $in: ['TAKEN', 'IN_PROGRESS'] } })
      .sort({ takenAt: 1 })
      .lean(),
    TicketModel.find(pendingFilter)
      .sort({ createdAt: 1 }) // Strict Chronological FIFO (oldest waiting first)
      .limit(query.limit)
      .lean(),
    TicketModel.aggregate<{ _id: string; count: number }>([
      { $match: { status: 'PENDING' } },
      { $group: { _id: '$priority', count: { $sum: 1 } } }
    ])
  ]);

  const prioMap = new Map(pendingPriorityCounts.map((p) => [p._id, p.count]));
  const urgentPending = prioMap.get('URGENT') ?? 0;
  const mediumPending = prioMap.get('MEDIUM') ?? 0;
  const normalPending = prioMap.get('NORMAL') ?? 0;
  const totalPending = urgentPending + mediumPending + normalPending;

  const maxQueueUpdatedAt = queue.reduce(
    (max, t) => Math.max(max, new Date(t.updatedAt).getTime()),
    0
  );
  const maxActiveUpdatedAt = myActiveTickets.reduce(
    (max, t) => Math.max(max, new Date(t.updatedAt).getTime()),
    0
  );

  const etag = buildWeakETag([
    'queue',
    userId,
    query.priority ?? 'ALL',
    totalPending,
    queue.length,
    maxQueueUpdatedAt,
    myActiveTickets.length,
    maxActiveUpdatedAt
  ]);

  return {
    data: {
      myActiveTickets,
      queue,
      summary: {
        totalPending,
        urgentPending,
        mediumPending,
        normalPending
      }
    },
    etag
  };
}

export async function getSupportResolvedHistory(userId: string) {
  const tickets = await TicketModel.find({
    takenBy: userId,
    status: 'FINISHED'
  })
    .sort({ finishedAt: -1 })
    .limit(50)
    .lean();

  return tickets;
}

export async function getTicketDetails(ticketId: string, user: AuthenticatedUser) {
  const ticket = await TicketModel.findById(ticketId).lean();
  if (!ticket) {
    throw new NotFoundError('Ticket not found', { ticketId });
  }

  if (user.role === 'TEAM' && ticket.teamId.toString() !== user.sub) {
    throw new ForbiddenError('NOT_TICKET_OWNER', 'You can only view your own team tickets');
  }

  const events = await TicketEventModel.find({ ticketId }).sort({ createdAt: 1 }).lean();
  return { ticket, events };
}

export async function updatePendingTicket(
  ticketId: string,
  input: UpdatePendingTicketInput,
  user: AuthenticatedUser
) {
  const updateFields: Record<string, unknown> = {};
  if (input.priority !== undefined) updateFields.priority = input.priority;
  if (input.emplacement !== undefined) updateFields.emplacement = input.emplacement;
  if (input.note !== undefined) updateFields.note = input.note;

  const updated = await TicketModel.findOneAndUpdate(
    { _id: ticketId, teamId: user.sub, status: 'PENDING' },
    { $set: updateFields },
    { new: true }
  ).lean();

  if (!updated) {
    const existing = await TicketModel.findById(ticketId).lean();
    if (!existing) {
      throw new NotFoundError('Ticket not found', { ticketId });
    }
    if (existing.teamId.toString() !== user.sub) {
      throw new ForbiddenError('NOT_TICKET_OWNER', 'You can only edit your own team tickets');
    }
    throw new ConflictError(
      'TICKET_NOT_PENDING',
      `Ticket #${existing.ticketNumber} is already ${existing.status} and can no longer be edited`,
      { ticketId, currentStatus: existing.status }
    );
  }

  await TicketEventModel.create({
    ticketId: updated._id,
    actorId: user.sub,
    actorRole: user.role,
    action: 'UPDATED',
    fromStatus: 'PENDING',
    toStatus: 'PENDING',
    metadata: { updatedFields: Object.keys(updateFields) }
  });

  return updated;
}

export async function cancelPendingTicket(ticketId: string, user: AuthenticatedUser) {
  const filter =
    user.role === 'ADMIN'
      ? { _id: ticketId, status: 'PENDING' }
      : { _id: ticketId, teamId: user.sub, status: 'PENDING' };

  const canceled = await TicketModel.findOneAndUpdate(
    filter,
    {
      $set: {
        status: 'CANCELED',
        canceledAt: new Date()
      }
    },
    { new: true }
  ).lean();

  if (!canceled) {
    const existing = await TicketModel.findById(ticketId).lean();
    if (!existing) {
      throw new NotFoundError('Ticket not found', { ticketId });
    }
    if (user.role !== 'ADMIN' && existing.teamId.toString() !== user.sub) {
      throw new ForbiddenError('NOT_TICKET_OWNER', 'You can only cancel your own team tickets');
    }
    throw new ConflictError(
      'TICKET_NOT_PENDING',
      `Ticket #${existing.ticketNumber} is currently ${existing.status} and cannot be canceled`,
      { ticketId, currentStatus: existing.status }
    );
  }

  await TicketEventModel.create({
    ticketId: canceled._id,
    actorId: user.sub,
    actorRole: user.role,
    action: 'CANCELED',
    fromStatus: 'PENDING',
    toStatus: 'CANCELED'
  });

  return canceled;
}

export async function takeTicket(ticketId: string, user: AuthenticatedUser) {
  const env = getEnv();

  const currentTakenCount = await TicketModel.countDocuments({
    takenBy: user.sub,
    status: { $in: ['TAKEN', 'IN_PROGRESS'] }
  });

  if (currentTakenCount >= env.MAX_TAKEN_PER_SUPPORT) {
    throw new ConflictError(
      'MENTOR_WORKLOAD_LIMIT_REACHED',
      `You already have ${currentTakenCount} active intervention(s). Finish or release your current ticket before claiming another.`,
      { currentTakenCount, maxAllowed: env.MAX_TAKEN_PER_SUPPORT }
    );
  }

  // Atomic single-document conditional lock (prevents race condition collisions)
  const claimed = await TicketModel.findOneAndUpdate(
    { _id: ticketId, status: 'PENDING' },
    {
      $set: {
        status: 'TAKEN',
        takenBy: user.sub,
        takenBySnapshot: {
          _id: user.sub,
          displayName: user.displayName
        },
        takenAt: new Date()
      }
    },
    { new: true }
  ).lean();

  if (!claimed) {
    const existing = await TicketModel.findById(ticketId).lean();
    if (!existing) {
      throw new NotFoundError('Ticket not found', { ticketId });
    }

    if (existing.status === 'TAKEN') {
      const winnerName = existing.takenBySnapshot?.displayName ?? 'another mentor';
      throw new ConflictError(
        'TICKET_ALREADY_TAKEN',
        `Ticket #${existing.ticketNumber} has already been claimed by ${winnerName}.`,
        {
          ticketId,
          currentStatus: existing.status,
          takenBy: existing.takenBySnapshot
        }
      );
    }

    throw new ConflictError(
      'TICKET_NOT_PENDING',
      `Ticket #${existing.ticketNumber} is currently ${existing.status}.`,
      { ticketId, currentStatus: existing.status }
    );
  }

  await TicketEventModel.create({
    ticketId: claimed._id,
    actorId: user.sub,
    actorRole: user.role,
    action: 'TAKEN',
    fromStatus: 'PENDING',
    toStatus: 'TAKEN'
  });

  return claimed;
}

export async function startFixingTicket(ticketId: string, user: AuthenticatedUser) {
  const filter =
    user.role === 'ADMIN'
      ? { _id: ticketId, status: 'TAKEN' }
      : { _id: ticketId, status: 'TAKEN', takenBy: user.sub };

  const inProgress = await TicketModel.findOneAndUpdate(
    filter,
    {
      $set: {
        status: 'IN_PROGRESS',
        inProgressAt: new Date()
      }
    },
    { new: true }
  ).lean();

  if (!inProgress) {
    const existing = await TicketModel.findById(ticketId).lean();
    if (!existing) {
      throw new NotFoundError('Ticket not found', { ticketId });
    }
    if (
      existing.status === 'TAKEN' &&
      user.role !== 'ADMIN' &&
      existing.takenBy?.toString() !== user.sub
    ) {
      throw new ForbiddenError('NOT_TICKET_OWNER', 'You can only start fixing a ticket you claimed');
    }
    throw new ConflictError(
      'TICKET_NOT_TAKEN',
      `Ticket #${existing.ticketNumber} is currently ${existing.status}`,
      { ticketId, currentStatus: existing.status }
    );
  }

  await TicketEventModel.create({
    ticketId: inProgress._id,
    actorId: user.sub,
    actorRole: user.role,
    action: 'STARTED_FIX',
    fromStatus: 'TAKEN',
    toStatus: 'IN_PROGRESS'
  });

  return inProgress;
}

export async function releaseTicket(
  ticketId: string,
  user: AuthenticatedUser,
  input: ReleaseTicketInput
) {
  const filter =
    user.role === 'ADMIN'
      ? { _id: ticketId, status: { $in: ['TAKEN', 'IN_PROGRESS'] } }
      : { _id: ticketId, status: { $in: ['TAKEN', 'IN_PROGRESS'] }, takenBy: user.sub };

  const previous = await TicketModel.findOne(filter).select('status').lean();

  const released = await TicketModel.findOneAndUpdate(
    filter,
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

  if (!released) {
    const existing = await TicketModel.findById(ticketId).lean();
    if (!existing) {
      throw new NotFoundError('Ticket not found', { ticketId });
    }
    if (
      (existing.status === 'TAKEN' || existing.status === 'IN_PROGRESS') &&
      user.role !== 'ADMIN' &&
      existing.takenBy?.toString() !== user.sub
    ) {
      throw new ForbiddenError('NOT_TICKET_OWNER', 'You can only release a ticket you claimed');
    }
    throw new ConflictError(
      'TICKET_NOT_TAKEN',
      `Ticket #${existing.ticketNumber} is currently ${existing.status}`,
      { ticketId, currentStatus: existing.status }
    );
  }

  await TicketEventModel.create({
    ticketId: released._id,
    actorId: user.sub,
    actorRole: user.role,
    action: 'RELEASED',
    fromStatus: previous?.status ?? 'TAKEN',
    toStatus: 'PENDING',
    metadata: input.reason ? { reason: input.reason } : undefined
  });

  return released;
}

export async function finishTicket(
  ticketId: string,
  user: AuthenticatedUser,
  input: FinishTicketInput
) {
  const filter =
    user.role === 'ADMIN'
      ? { _id: ticketId, status: { $in: ['TAKEN', 'IN_PROGRESS'] } }
      : { _id: ticketId, status: { $in: ['TAKEN', 'IN_PROGRESS'] }, takenBy: user.sub };

  const previous = await TicketModel.findOne(filter).select('status').lean();

  const finished = await TicketModel.findOneAndUpdate(
    filter,
    {
      $set: {
        status: 'FINISHED',
        finishedAt: new Date(),
        ...(input.resolutionNote ? { resolutionNote: input.resolutionNote } : {})
      }
    },
    { new: true }
  ).lean();

  if (!finished) {
    const existing = await TicketModel.findById(ticketId).lean();
    if (!existing) {
      throw new NotFoundError('Ticket not found', { ticketId });
    }
    if (
      (existing.status === 'TAKEN' || existing.status === 'IN_PROGRESS') &&
      user.role !== 'ADMIN' &&
      existing.takenBy?.toString() !== user.sub
    ) {
      throw new ForbiddenError('NOT_TICKET_OWNER', 'You can only finish a ticket you claimed');
    }
    throw new ConflictError(
      'TICKET_NOT_TAKEN',
      `Ticket #${existing.ticketNumber} is currently ${existing.status}`,
      { ticketId, currentStatus: existing.status }
    );
  }

  await TicketEventModel.create({
    ticketId: finished._id,
    actorId: user.sub,
    actorRole: user.role,
    action: 'FINISHED',
    fromStatus: previous?.status ?? 'TAKEN',
    toStatus: 'FINISHED',
    metadata: input.resolutionNote ? { resolutionNote: input.resolutionNote } : undefined
  });

  return finished;
}
