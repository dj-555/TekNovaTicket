import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { validate } from '../../middlewares/validate.js';
import { handleGetMe, handleLogin, handleLogout, handleRefresh } from './auth.controller.js';
import { loginSchema, refreshSchema } from './auth.schemas.js';

export const authRouter = Router();

authRouter.post('/login', validate({ body: loginSchema }), handleLogin);
authRouter.post('/refresh', validate({ body: refreshSchema }), handleRefresh);
authRouter.post('/logout', authenticate, handleLogout);
authRouter.get('/me', authenticate, handleGetMe);
