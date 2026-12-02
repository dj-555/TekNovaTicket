import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorize } from '../../middlewares/authorize.js';
import { validate } from '../../middlewares/validate.js';
import {
  handleCreateUser,
  handleForceReleaseTicket,
  handleGetAdminStats,
  handleGetUser,
  handleListAdminTickets,
  handleListUsers,
  handleUpdateUser
} from './admin.controller.js';
import {
  createUserSchema,
  forceReleaseSchema,
  listAdminTicketsQuerySchema,
  listUsersQuerySchema,
  updateUserSchema,
  userIdParamsSchema
} from './admin.schemas.js';

export const adminRouter = Router();

adminRouter.use(authenticate, authorize('ADMIN'));

adminRouter.get('/users', validate({ query: listUsersQuerySchema }), handleListUsers);
adminRouter.post('/users', validate({ body: createUserSchema }), handleCreateUser);
adminRouter.get('/users/:id', validate({ params: userIdParamsSchema }), handleGetUser);
adminRouter.patch(
  '/users/:id',
  validate({ params: userIdParamsSchema, body: updateUserSchema }),
  handleUpdateUser
);

adminRouter.get('/stats', handleGetAdminStats);
adminRouter.get(
  '/tickets',
  validate({ query: listAdminTicketsQuerySchema }),
  handleListAdminTickets
);
adminRouter.post(
  '/tickets/:id/force-release',
  validate({ params: userIdParamsSchema, body: forceReleaseSchema }),
  handleForceReleaseTicket
);
