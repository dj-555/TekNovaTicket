import { connectToDatabase } from '../config/database.js';
import { AuthAttemptModel } from '../models/authAttempt.model.js';
import { CounterModel } from '../models/counter.model.js';
import { TicketModel } from '../models/ticket.model.js';
import { TicketEventModel } from '../models/ticketEvent.model.js';
import { UserModel } from '../models/user.model.js';
import { logger } from '../shared/logger.js';

async function syncIndexes(): Promise<void> {
  await connectToDatabase();

  await Promise.all([
    UserModel.syncIndexes(),
    TicketModel.syncIndexes(),
    TicketEventModel.syncIndexes(),
    CounterModel.syncIndexes(),
    AuthAttemptModel.syncIndexes()
  ]);

  logger.info('All MongoDB collection indexes synchronized successfully');
  process.exit(0);
}

syncIndexes().catch((err: unknown) => {
  logger.error({ err }, 'Index synchronization failed');
  process.exit(1);
});
