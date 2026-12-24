import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../../common/middleware/auth.middleware.js';
import { validateRequest } from '../../common/middleware/validate.middleware.js';
import * as authController from './auth.controller.js';
import { googleLoginSchema, loginSchema, logoutSchema, refreshSchema, registerSchema } from './auth.schema.js';

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { code: 'RATE_LIMITED', message: 'Too many authentication attempts. Try again later.', details: [] },
  },
});

export const authRouter = Router();

authRouter.get('/providers', authController.getProviders);
authRouter.post('/setup-admin', authLimiter, validateRequest({ body: registerSchema }), authController.setupAdmin);
authRouter.post('/register', authLimiter, validateRequest({ body: registerSchema }), authController.register);
authRouter.post('/login', authLimiter, validateRequest({ body: loginSchema }), authController.login);
authRouter.post('/google', authLimiter, validateRequest({ body: googleLoginSchema }), authController.googleLogin);
authRouter.post('/refresh', validateRequest({ body: refreshSchema }), authController.refresh);
authRouter.post('/logout', requireAuth, validateRequest({ body: logoutSchema }), authController.logout);
