import { createHash, randomBytes, randomInt } from 'node:crypto';
import { env } from '../../platform/config/env.js';
import {
  comparePassword,
  compareAgainstDummyHash,
  hashPassword,
} from '../../platform/auth/password.js';
import { signAccessToken } from '../../platform/auth/jwt.js';
import { toSessionUser } from '../../platform/auth/sessionUser.js';
import {
  issueRefreshToken,
  revokeAllFamilies,
  revokeFamily,
  rotateRefreshToken,
  InvalidRefreshTokenError,
  TokenReuseError,
} from '../../platform/auth/refreshTokenStore.js';
import { sendPasswordResetEmail, sendVerificationCodeEmail } from '../../platform/mailer/index.js';
import { once } from '../../platform/throttle.js';
import { notifyAdminsOfApplicant, notifyModeratorsOfApplicant } from '../email/applicants.js';
import { ConflictError, UnauthorizedError, ValidationError } from '../../platform/errors/AppError.js';
import { assertDepartmentExists } from '../admin/departmentLookup.js';
import { prisma } from '../../platform/prisma/client.js';
import * as repo from './auth.repository.js';
import type {
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResendVerificationInput,
  ResetPasswordInput,
  VerifyEmailInput,
} from './auth.schema.js';

const VERIFICATION_CODE_TTL_MINUTES = 15;
const MAX_VERIFICATION_ATTEMPTS = 5;
const PASSWORD_RESET_TTL_HOURS = 1;

function generateVerificationCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0');
}

function hashCode(code: string): string {
  return createHash('sha256').update(code).digest('hex');
}

interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  refreshFamilyId: string;
}

async function issueSession(user: { id: string; role: string; universityId: string }): Promise<SessionTokens> {
  const accessToken = signAccessToken({
    sub: user.id,
    role: user.role as never,
    universityId: user.universityId,
  });
  const { token: refreshToken, familyId: refreshFamilyId } = await issueRefreshToken(user.id);
  return { accessToken, refreshToken, refreshFamilyId };
}

export async function register(input: RegisterInput) {
  const existing = await repo.findUserByEmail(input.email);
  if (existing) {
    throw new ConflictError('An account with this email already exists');
  }

  const domain = input.email.split('@')[1];
  const university =
    (await repo.findUniversityByEmailDomain(domain)) ?? (await repo.findFirstUniversity());
  if (!university) {
    throw new ValidationError('No university is configured for this environment');
  }

  await assertDepartmentExists(university.id, input.department);
  if (input.batchId) {
    const batch = await prisma.batch.findUnique({ where: { id: input.batchId } });
    if (!batch || batch.universityId !== university.id || batch.department !== input.department || batch.archivedAt) {
      throw new ValidationError(`Choose one of ${input.department}'s batches`);
    }
  }

  const passwordHash = await hashPassword(input.password);
  const user = await repo.createUserWithProfile({
    email: input.email,
    passwordHash,
    universityId: university.id,
    fullName: input.name,
    studentId: input.studentId,
    department: input.department,
    graduationYear: Number(input.gradYear),
    batchId: input.batchId,
  });

  await issueVerificationCode(user.id, user.email);

  return { id: user.id, email: user.email, status: user.status };
}

async function issueVerificationCode(userId: string, email: string) {
  const code = generateVerificationCode();
  const expiresAt = new Date(Date.now() + VERIFICATION_CODE_TTL_MINUTES * 60 * 1000);
  await repo.upsertEmailVerification(userId, hashCode(code), expiresAt, env.EXPOSE_PLAINTEXT_SECRETS ? code : undefined);
  await sendVerificationCodeEmail(email, code);
}

export async function resendVerification(input: ResendVerificationInput) {
  const user = await repo.findUserByEmail(input.email);
  // Same response whether the account exists or not — don't leak account existence.
  if (!user || user.status !== 'REGISTERED') return;
  // Real email now: at most one resend per address per minute (still answers 204 either way).
  if (!(await once(`email:verify:${user.email}`, 60))) return;
  await issueVerificationCode(user.id, user.email);
}

export async function verifyEmail(input: VerifyEmailInput) {
  const user = await repo.findUserByEmail(input.email);
  if (!user) throw new UnauthorizedError('Invalid verification code');

  const verification = await repo.findEmailVerificationByUserId(user.id);
  if (!verification) throw new UnauthorizedError('Invalid verification code');

  if (verification.attempts >= MAX_VERIFICATION_ATTEMPTS) {
    throw new UnauthorizedError('Too many attempts — request a new code');
  }
  if (verification.expiresAt < new Date()) {
    throw new UnauthorizedError('Verification code has expired — request a new one');
  }
  if (verification.codeHash !== hashCode(input.code)) {
    await repo.incrementVerificationAttempts(user.id);
    throw new UnauthorizedError('Incorrect verification code');
  }

  await repo.markEmailVerified(user.id);
  await repo.deleteEmailVerification(user.id);

  // They are now waiting for approval: tell their department's admins.
  if (user.role === 'ALUMNI' && user.reviewedAt === null) {
    const department = await repo.findDepartmentOf(user.id);
    if (department) await notifyAdminsOfApplicant(department);
    await notifyModeratorsOfApplicant(user.id);
  }

  const session = await issueSession({ id: user.id, role: user.role, universityId: user.universityId });
  return { user: toSessionUser({ ...user, status: 'EMAIL_VERIFIED' }), session };
}

export async function login(input: LoginInput) {
  const user = await repo.findUserByEmail(input.email);

  if (!user) {
    await compareAgainstDummyHash(input.password); // pad timing — architecture §8.4
    throw new UnauthorizedError('Invalid email or password');
  }

  const passwordOk = await comparePassword(input.password, user.passwordHash);
  if (!passwordOk) {
    throw new UnauthorizedError('Invalid email or password');
  }

  if (user.status === 'REGISTERED') {
    throw new UnauthorizedError('Please verify your email before logging in');
  }
  if (user.status === 'SUSPENDED') {
    throw new UnauthorizedError('This account has been suspended');
  }

  const session = await issueSession({ id: user.id, role: user.role, universityId: user.universityId });
  return { user: toSessionUser(user), session };
}

export async function refresh(userId: string, familyId: string, presentedToken: string) {
  try {
    const rotated = await rotateRefreshToken(userId, familyId, presentedToken);
    const user = await repo.findUserById(userId);
    if (!user) throw new UnauthorizedError();
    const accessToken = signAccessToken({ sub: user.id, role: user.role, universityId: user.universityId });
    return { accessToken, refreshToken: rotated.token, refreshFamilyId: rotated.familyId };
  } catch (err) {
    if (err instanceof TokenReuseError || err instanceof InvalidRefreshTokenError) {
      throw new UnauthorizedError(err.message);
    }
    throw err;
  }
}

export async function logout(userId: string, familyId: string) {
  await revokeFamily(userId, familyId);
}

export async function forgotPassword(input: ForgotPasswordInput) {
  const user = await repo.findUserByEmail(input.email);
  if (!user) return; // don't leak whether the account exists
  if (!(await once(`email:reset:${user.email}`, 60))) return; // at most one reset email per address per minute

  const rawToken = await issuePasswordToken(user.id, PASSWORD_RESET_TTL_HOURS);
  await sendPasswordResetEmail(user.email, rawToken);
}

/**
 * Mints a single-use "set a password" token (stored hashed). Used for forgot-password
 * (1 hour) and for admin invitations (7 days) — both finish at /reset-password.
 */
export async function issuePasswordToken(userId: string, ttlHours: number): Promise<string> {
  const rawToken = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);
  await repo.createPasswordReset(userId, hashCode(rawToken), expiresAt, env.EXPOSE_PLAINTEXT_SECRETS ? rawToken : undefined);
  return rawToken;
}

export async function resetPassword(input: ResetPasswordInput) {
  const tokenHash = hashCode(input.token);
  const reset = await repo.findPasswordResetByTokenHash(tokenHash);
  if (!reset || reset.usedAt || reset.expiresAt < new Date()) {
    throw new UnauthorizedError('Reset link is invalid or has expired');
  }

  const passwordHash = await hashPassword(input.newPassword);
  await repo.updatePasswordHash(reset.userId, passwordHash);
  await repo.markPasswordResetUsed(reset.id);
  // Force re-login everywhere after a password reset.
  await revokeAllFamilies(reset.userId);
}

export async function changePassword(userId: string, input: ChangePasswordInput) {
  const user = await repo.findUserById(userId);
  if (!user) throw new UnauthorizedError();

  const currentOk = await comparePassword(input.currentPassword, user.passwordHash);
  if (!currentOk) throw new UnauthorizedError('Current password is incorrect');
  if (input.currentPassword === input.newPassword) {
    throw new ValidationError('Choose a password different from your current one');
  }

  const passwordHash = await hashPassword(input.newPassword);
  await repo.updatePasswordHash(userId, passwordHash);
  await revokeAllFamilies(userId);
}
