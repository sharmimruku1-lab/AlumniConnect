import type { Request, Response } from 'express';
import { UnauthorizedError } from '../../platform/errors/AppError.js';
import * as authService from './auth.service.js';
import type {
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResendVerificationInput,
  ResetPasswordInput,
  VerifyEmailInput,
} from './auth.schema.js';

const REFRESH_COOKIE = 'refreshToken';

/**
 * The refresh cookie packs userId + familyId + the opaque token together
 * (delimited by '.', which never appears in a uuid or a base64url string),
 * so refresh/logout don't need a separate lookup table to find which family
 * a bare token belongs to. The cookie is httpOnly/Secure/SameSite=Strict —
 * JS on the frontend never reads or constructs this value.
 */
function packRefreshCookie(userId: string, familyId: string, token: string): string {
  return `${userId}.${familyId}.${token}`;
}

function unpackRefreshCookie(value: string): { userId: string; familyId: string; token: string } {
  const [userId, familyId, ...rest] = value.split('.');
  const token = rest.join('.');
  if (!userId || !familyId || !token) {
    throw new UnauthorizedError('Malformed refresh token');
  }
  return { userId, familyId, token };
}

function setRefreshCookie(res: Response, userId: string, familyId: string, token: string) {
  res.cookie(REFRESH_COOKIE, packRefreshCookie(userId, familyId, token), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 7) * 24 * 60 * 60 * 1000,
    path: '/api/v1/auth',
  });
}

function clearRefreshCookie(res: Response) {
  res.clearCookie(REFRESH_COOKIE, { path: '/api/v1/auth' });
}

export async function registerHandler(req: Request, res: Response) {
  const result = await authService.register(req.body as RegisterInput);
  res.status(201).json({ data: result });
}

export async function resendVerificationHandler(req: Request, res: Response) {
  await authService.resendVerification(req.body as ResendVerificationInput);
  res.status(204).send();
}

export async function verifyEmailHandler(req: Request, res: Response) {
  const { user, session } = await authService.verifyEmail(req.body as VerifyEmailInput);
  setRefreshCookie(res, user.id, session.refreshFamilyId, session.refreshToken);
  res.status(200).json({ data: { user, accessToken: session.accessToken } });
}

export async function loginHandler(req: Request, res: Response) {
  const { user, session } = await authService.login(req.body as LoginInput);
  setRefreshCookie(res, user.id, session.refreshFamilyId, session.refreshToken);
  res.status(200).json({ data: { user, accessToken: session.accessToken } });
}

export async function refreshHandler(req: Request, res: Response) {
  const raw = req.cookies?.[REFRESH_COOKIE];
  if (!raw) throw new UnauthorizedError('No refresh token presented');

  const { userId, familyId, token } = unpackRefreshCookie(raw);
  const rotated = await authService.refresh(userId, familyId, token);
  setRefreshCookie(res, userId, rotated.refreshFamilyId, rotated.refreshToken);
  res.status(200).json({ data: { accessToken: rotated.accessToken } });
}

export async function logoutHandler(req: Request, res: Response) {
  const raw = req.cookies?.[REFRESH_COOKIE];
  if (raw) {
    const { userId, familyId } = unpackRefreshCookie(raw);
    await authService.logout(userId, familyId);
  }
  clearRefreshCookie(res);
  res.status(204).send();
}

export async function forgotPasswordHandler(req: Request, res: Response) {
  await authService.forgotPassword(req.body as ForgotPasswordInput);
  res.status(204).send();
}

export async function resetPasswordHandler(req: Request, res: Response) {
  await authService.resetPassword(req.body as ResetPasswordInput);
  res.status(204).send();
}

export async function changePasswordHandler(req: Request, res: Response) {
  await authService.changePassword(req.user!.sub, req.body as ChangePasswordInput);
  res.status(204).send();
}
