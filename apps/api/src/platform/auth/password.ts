import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, env.BCRYPT_COST);
}

export function comparePassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

/**
 * A dummy hash to compare against when a login's email lookup fails, so the
 * "unknown email" and "wrong password" paths take roughly the same amount of
 * time — architecture §8.4. Generated lazily at the configured BCRYPT_COST
 * (rather than hardcoded) so timing stays consistent even where cost is
 * lowered for test speed.
 */
let dummyHash: Promise<string> | undefined;

export function compareAgainstDummyHash(plain: string): Promise<boolean> {
  if (!dummyHash) {
    dummyHash = bcrypt.hash('dummy-password-for-timing-parity', env.BCRYPT_COST);
  }
  return dummyHash.then((hash) => bcrypt.compare(plain, hash));
}
