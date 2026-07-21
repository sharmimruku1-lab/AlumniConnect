import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { redis } from '../redis/client.js';
import { env } from '../config/env.js';

/**
 * Rotating refresh tokens stored hashed in Redis — architecture §8.1.
 *
 * Each login starts a "family" (familyId). Every refresh rotates the token
 * within that family and overwrites the stored hash. If a token that has
 * already been rotated away is presented again (a replay — the classic sign
 * of a stolen refresh token being used after the legitimate client already
 * moved on), the ENTIRE family is revoked, not just the one token. That's
 * the non-negotiable behavior architecture §17 calls out as a required test.
 *
 * Redis key: refresh:<userId>:<familyId> -> sha256(current token)
 */

const KEY_PREFIX = 'refresh';

function ttlSeconds(): number {
  return env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60;
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function key(userId: string, familyId: string): string {
  return `${KEY_PREFIX}:${userId}:${familyId}`;
}

export interface IssuedRefreshToken {
  token: string;
  familyId: string;
}

/** Starts a brand new token family — called on login. */
export async function issueRefreshToken(userId: string): Promise<IssuedRefreshToken> {
  const familyId = randomUUID();
  const token = randomBytes(32).toString('base64url');
  await redis.set(key(userId, familyId), hashToken(token), 'EX', ttlSeconds());
  return { token, familyId };
}

export class TokenReuseError extends Error {
  constructor() {
    super('Refresh token reuse detected; token family revoked');
    this.name = 'TokenReuseError';
  }
}

export class InvalidRefreshTokenError extends Error {
  constructor() {
    super('Refresh token is invalid or expired');
    this.name = 'InvalidRefreshTokenError';
  }
}

/**
 * Verifies the presented token against the current value stored for its
 * family and, if valid, rotates it to a new token. Throws TokenReuseError
 * (after revoking the family) if the presented token doesn't match what's
 * currently stored — it was already rotated away, meaning this is a replay.
 */
export async function rotateRefreshToken(
  userId: string,
  familyId: string,
  presentedToken: string,
): Promise<IssuedRefreshToken> {
  const redisKey = key(userId, familyId);
  const storedHash = await redis.get(redisKey);

  if (!storedHash) {
    throw new InvalidRefreshTokenError();
  }

  if (storedHash !== hashToken(presentedToken)) {
    await redis.del(redisKey);
    throw new TokenReuseError();
  }

  const newToken = randomBytes(32).toString('base64url');
  await redis.set(redisKey, hashToken(newToken), 'EX', ttlSeconds());
  return { token: newToken, familyId };
}

export async function revokeFamily(userId: string, familyId: string): Promise<void> {
  await redis.del(key(userId, familyId));
}

/** Revokes every active refresh-token family for a user — used after a password reset. */
export async function revokeAllFamilies(userId: string): Promise<void> {
  const pattern = `${KEY_PREFIX}:${userId}:*`;
  const keys = await redis.keys(pattern);
  if (keys.length > 0) {
    await redis.del(...keys);
  }
}
