import type { NextFunction, Request, Response } from 'express';
import { verifyAccessToken } from '../platform/auth/jwt.js';
import { ForbiddenError } from '../platform/errors/AppError.js';
import { prisma } from '../platform/prisma/client.js';

/**
 * The verification gate: an alumnus whose account no admin has reviewed yet
 * (User.reviewedAt is null) may only call /me (to see their own status and
 * finish their profile) and /public. Everything else answers 403
 * PENDING_APPROVAL. Looked up in the DB per request — not from the JWT — so
 * an admin's approval takes effect immediately.
 *
 * Admin accounts are limited to admin features (see the branch below).
 *
 * Mounted after /auth and before the feature routers. Requests without a
 * valid bearer token pass straight through; requireAuth on the route
 * rejects them with the usual 401.
 */
export async function approvalGate(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) return next();

    let userId: string;
    try {
      userId = verifyAccessToken(header.slice('Bearer '.length)).sub;
    } catch {
      return next();
    }

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true, status: true, reviewedAt: true } });
    // A suspended account loses access immediately, even with a still-valid access token.
    if (user?.status === 'SUSPENDED') {
      return next(new ForbiddenError('This account has been suspended', 'ACCOUNT_SUSPENDED'));
    }

    // Admin accounts are admin-only: no feed, jobs, events, messaging, network
    // or search. They may read their own session (/me), use /admin, open a
    // member profile they're entitled to (the service decides), and /public.
    if (user && (user.role === 'SUPER_ADMIN' || user.role === 'DEPT_ADMIN')) {
      const allowed =
        (req.path === '/me' && req.method === 'GET') ||
        req.path.startsWith('/admin/') ||
        req.path.startsWith('/alumni/') ||
        req.path.startsWith('/public/');
      return allowed ? next() : next(new ForbiddenError('Admin accounts cannot use member features', 'ADMIN_ONLY'));
    }

    if (req.path === '/me' || req.path.startsWith('/public/')) return next();
    if (user && (user.role === 'ALUMNI' || user.role === 'STUDENT') && user.reviewedAt === null) {
      return next(new ForbiddenError('Your account is awaiting approval by an administrator', 'PENDING_APPROVAL'));
    }
    next();
  } catch (err) {
    next(err);
  }
}
