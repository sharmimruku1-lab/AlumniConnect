import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validateBody } from '../../middleware/validateBody.js';
import { loginEmailRateLimiter, loginIpRateLimiter } from '../../middleware/rateLimiters.js';
import {
  changePasswordHandler,
  forgotPasswordHandler,
  loginHandler,
  logoutHandler,
  refreshHandler,
  registerHandler,
  resendVerificationHandler,
  resetPasswordHandler,
  verifyEmailHandler,
} from './auth.controller.js';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from './auth.schema.js';

export const authRouter = Router();

authRouter.post('/register', validateBody(registerSchema), asyncHandler(registerHandler));
authRouter.post('/verify-email', validateBody(verifyEmailSchema), asyncHandler(verifyEmailHandler));
authRouter.post(
  '/resend-verification',
  validateBody(resendVerificationSchema),
  asyncHandler(resendVerificationHandler),
);
authRouter.post(
  '/login',
  loginIpRateLimiter,
  validateBody(loginSchema),
  loginEmailRateLimiter,
  asyncHandler(loginHandler),
);
authRouter.post('/refresh', asyncHandler(refreshHandler));
authRouter.post('/logout', asyncHandler(logoutHandler));
authRouter.post('/forgot-password', validateBody(forgotPasswordSchema), asyncHandler(forgotPasswordHandler));
authRouter.post('/reset-password', validateBody(resetPasswordSchema), asyncHandler(resetPasswordHandler));
authRouter.patch(
  '/password',
  requireAuth,
  validateBody(changePasswordSchema),
  asyncHandler(changePasswordHandler),
);
