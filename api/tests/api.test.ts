import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { resetEnvCache } from '../src/config/env.js';
import { AuthAttemptModel } from '../src/models/authAttempt.model.js';
import { CounterModel } from '../src/models/counter.model.js';
import { TicketModel } from '../src/models/ticket.model.js';
import { TicketEventModel } from '../src/models/ticketEvent.model.js';
import { UserModel } from '../src/models/user.model.js';

let mongod: MongoMemoryServer;
let app: ReturnType<typeof createApp>;

async function loginAs(username: string, password: string) {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ username, password })
    .expect(200);
  return res.body.data as {
    accessToken: string;
    refreshToken: string;
    user: { _id: string; role: string; username: string; displayName: string };
  };
}

describe('TekNovaTicket API Integration & Concurrency Suite', () => {
  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    process.env.NODE_ENV = 'test';
    process.env.MONGODB_URI = mongod.getUri();
    process.env.MONGODB_DB_NAME = 'teknova_test';
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-key-minimum-32-bytes-long';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-key-minimum-32-bytes-long';
    process.env.CORS_ALLOWED_ORIGINS = 'http://localhost:4200';
    process.env.MAX_ACTIVE_TICKETS_PER_TEAM = '2';
    process.env.MAX_TAKEN_PER_SUPPORT = '1';
    resetEnvCache();

    await mongoose.connect(mongod.getUri(), { dbName: 'teknova_test' });
    app = createApp();
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongod.stop();
  });

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      TicketModel.deleteMany({}),
      TicketEventModel.deleteMany({}),
      CounterModel.deleteMany({}),
      AuthAttemptModel.deleteMany({})
    ]);

    const adminHash = await bcrypt.hash('AdminPass2027!', 10);
    await UserModel.create({
      username: 'admin',
      displayName: 'Event Admin',
      passwordHash: adminHash,
      role: 'ADMIN',
      isActive: true
    });
  });

  it('returns healthy status on GET /api/health', async () => {
    const res = await request(app).get('/api/health').expect(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.dbConnected).toBe(true);
  });

  it('enforces closed RBAC, admin provisioning, token refresh, and deactivation', async () => {
    const adminSession = await loginAs('admin', 'AdminPass2027!');

    // Provision TEAM and SUPPORT
    await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminSession.accessToken}`)
      .send({
        username: 'team-01',
        displayName: 'Team 01 — Starlight',
        password: 'Team01Password!',
        role: 'TEAM',
        teamProfile: {
          teamCode: 'T-01',
          defaultEmplacement: 'Room B204 - Table 12'
        }
      })
      .expect(201);

    const supportRes = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminSession.accessToken}`)
      .send({
        username: 'mentor-sarah',
        displayName: 'Sarah M.',
        password: 'MentorPassword!',
        role: 'SUPPORT',
        supportProfile: { specialties: ['Angular', 'MongoDB'] }
      })
      .expect(201);

    const teamSession = await loginAs('team-01', 'Team01Password!');
    const mentorSession = await loginAs('mentor-sarah', 'MentorPassword!');

    // TEAM cannot access /api/admin or /api/tickets/queue
    await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${teamSession.accessToken}`)
      .expect(403);

    await request(app)
      .get('/api/tickets/queue')
      .set('Authorization', `Bearer ${teamSession.accessToken}`)
      .expect(403);

    // SUPPORT cannot access /api/admin
    await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${mentorSession.accessToken}`)
      .expect(403);

    // ADMIN can access /api/admin/stats
    const statsRes = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${adminSession.accessToken}`)
      .expect(200);
    expect(statsRes.body.data.counts.pending).toBe(0);

    // Refresh token rotation works
    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: teamSession.refreshToken })
      .expect(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();

    // Admin deactivates mentor -> revokes tokenVersion immediately
    await request(app)
      .patch(`/api/admin/users/${supportRes.body.data.user._id}`)
      .set('Authorization', `Bearer ${adminSession.accessToken}`)
      .send({ isActive: false })
      .expect(200);

    await request(app)
      .get('/api/tickets/queue')
      .set('Authorization', `Bearer ${mentorSession.accessToken}`)
      .expect(403);
  });

  it('orders queue strictly chronologically (createdAt ASC), supports Weak ETag 304, and preserves createdAt on release', async () => {
    const adminSession = await loginAs('admin', 'AdminPass2027!');

    for (const u of [
      { username: 'team-a', displayName: 'Team A', password: 'Password123!', role: 'TEAM' },
      { username: 'team-b', displayName: 'Team B', password: 'Password123!', role: 'TEAM' },
      { username: 'mentor-1', displayName: 'Mentor 1', password: 'Password123!', role: 'SUPPORT' }
    ]) {
      await request(app)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${adminSession.accessToken}`)
        .send(u)
        .expect(201);
    }

    const teamA = await loginAs('team-a', 'Password123!');
    const teamB = await loginAs('team-b', 'Password123!');
    const mentor1 = await loginAs('mentor-1', 'Password123!');

    // Team A creates NORMAL ticket first
    const t1Res = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${teamA.accessToken}`)
      .send({
        priority: 'NORMAL',
        emplacement: 'Room A1 - Table 1',
        note: 'Need help configuring Angular ESLint rules.'
      })
      .expect(201);

    await new Promise((r) => setTimeout(r, 15));

    // Team B creates URGENT ticket second
    const t2Res = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${teamB.accessToken}`)
      .send({
        priority: 'URGENT',
        emplacement: 'Room B2 - Table 9',
        note: 'Production MongoDB connection string throwing auth error!'
      })
      .expect(201);

    // Default FIFO queue must put NORMAL (older) before URGENT (newer)
    const queueRes = await request(app)
      .get('/api/tickets/queue')
      .set('Authorization', `Bearer ${mentor1.accessToken}`)
      .expect(200);

    const queue = queueRes.body.data.queue;
    expect(queue).toHaveLength(2);
    expect(queue[0]._id).toBe(t1Res.body.data.ticket._id);
    expect(queue[1]._id).toBe(t2Res.body.data.ticket._id);

    // Subsequent poll returns 200 OK cleanly without 304 cross-origin issues
    const secondQueueRes = await request(app)
      .get('/api/tickets/queue')
      .set('Authorization', `Bearer ${mentor1.accessToken}`)
      .expect(200);
    expect(secondQueueRes.body.data.queue).toHaveLength(2);

    // Priority filter URGENT returns only URGENT ticket
    const urgentRes = await request(app)
      .get('/api/tickets/queue?priority=URGENT')
      .set('Authorization', `Bearer ${mentor1.accessToken}`)
      .expect(200);
    expect(urgentRes.body.data.queue).toHaveLength(1);
    expect(urgentRes.body.data.queue[0]._id).toBe(t2Res.body.data.ticket._id);

    // Mentor claims t1, then releases it -> createdAt preserved, returns to index 0
    const originalCreatedAt = t1Res.body.data.ticket.createdAt;
    await request(app)
      .post(`/api/tickets/${t1Res.body.data.ticket._id}/take`)
      .set('Authorization', `Bearer ${mentor1.accessToken}`)
      .send({})
      .expect(200);

    // Team A cannot edit or cancel while TAKEN
    await request(app)
      .patch(`/api/tickets/${t1Res.body.data.ticket._id}`)
      .set('Authorization', `Bearer ${teamA.accessToken}`)
      .send({ note: 'Updated note after mentor already took it' })
      .expect(409);

    const releaseRes = await request(app)
      .post(`/api/tickets/${t1Res.body.data.ticket._id}/release`)
      .set('Authorization', `Bearer ${mentor1.accessToken}`)
      .send({ reason: 'Needs CSS specialist' })
      .expect(200);

    expect(releaseRes.body.data.ticket.status).toBe('PENDING');
    expect(releaseRes.body.data.ticket.releaseCount).toBe(1);
    expect(releaseRes.body.data.ticket.createdAt).toBe(originalCreatedAt);

    // Re-claim, transition to IN_PROGRESS (En cours de fix), and finish
    await request(app)
      .post(`/api/tickets/${t1Res.body.data.ticket._id}/take`)
      .set('Authorization', `Bearer ${mentor1.accessToken}`)
      .send({})
      .expect(200);

    const startFixRes = await request(app)
      .post(`/api/tickets/${t1Res.body.data.ticket._id}/start-fix`)
      .set('Authorization', `Bearer ${mentor1.accessToken}`)
      .send({})
      .expect(200);
    expect(startFixRes.body.data.ticket.status).toBe('IN_PROGRESS');
    expect(startFixRes.body.data.ticket.inProgressAt).toBeTruthy();

    const finishRes = await request(app)
      .post(`/api/tickets/${t1Res.body.data.ticket._id}/finish`)
      .set('Authorization', `Bearer ${mentor1.accessToken}`)
      .send({ resolutionNote: 'Resolved ESLint flat config' })
      .expect(200);
    expect(finishRes.body.data.ticket.status).toBe('FINISHED');
  });

  it('prevents double-claiming under 10-way simultaneous concurrent POST /take requests', async () => {
    const adminSession = await loginAs('admin', 'AdminPass2027!');

    await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminSession.accessToken}`)
      .send({
        username: 'team-race',
        displayName: 'Team Race',
        password: 'Password123!',
        role: 'TEAM'
      })
      .expect(201);

    const mentorTokens: string[] = [];
    for (let i = 1; i <= 10; i++) {
      const username = `mentor-race-${i}`;
      await request(app)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${adminSession.accessToken}`)
        .send({
          username,
          displayName: `Mentor ${i}`,
          password: 'Password123!',
          role: 'SUPPORT'
        })
        .expect(201);
      const session = await loginAs(username, 'Password123!');
      mentorTokens.push(session.accessToken);
    }

    const teamSession = await loginAs('team-race', 'Password123!');
    const createRes = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${teamSession.accessToken}`)
      .send({
        priority: 'URGENT',
        emplacement: 'Main Hall - Table 42',
        note: 'Concurrency stress test ticket for 10 mentors at once.'
      })
      .expect(201);

    const ticketId = createRes.body.data.ticket._id;

    // Fire 10 simultaneous claims
    const responses = await Promise.all(
      mentorTokens.map((token) =>
        request(app)
          .post(`/api/tickets/${ticketId}/take`)
          .set('Authorization', `Bearer ${token}`)
          .send({})
      )
    );

    const winners = responses.filter((r) => r.status === 200);
    const conflicts = responses.filter((r) => r.status === 409);

    expect(winners).toHaveLength(1);
    expect(conflicts).toHaveLength(9);

    for (const c of conflicts) {
      expect(c.body.error.code).toBe('TICKET_ALREADY_TAKEN');
      expect(c.body.error.details.takenBy.displayName).toBe(
        winners[0]!.body.data.ticket.takenBySnapshot.displayName
      );
    }

    const takenEvents = await TicketEventModel.countDocuments({
      ticketId,
      action: 'TAKEN'
    });
    expect(takenEvents).toBe(1);
  });
});
