import { prisma } from '../../platform/prisma/client.js';

export async function findDepartmentOf(userId: string): Promise<string | null> {
  const p = await prisma.alumniProfile.findUnique({ where: { userId }, select: { department: true } });
  return p?.department ?? null;
}

export function findUniversityByEmailDomain(domain: string) {
  return prisma.university.findUnique({ where: { emailDomain: domain } });
}

export function findFirstUniversity() {
  // This pass has exactly one seeded university; register() falls back to
  // it if the submitted email's domain doesn't match one on file, so a
  // single-university dev/demo setup never blocks registration.
  return prisma.university.findFirst();
}

export function findUserByEmail(email: string) {
  return prisma.user.findUnique({ where: { email }, include: { profile: true } });
}

export function findUserById(id: string) {
  return prisma.user.findUnique({ where: { id }, include: { profile: true } });
}

export function createUserWithProfile(params: {
  email: string;
  passwordHash: string;
  universityId: string;
  fullName: string;
  studentId?: string;
  department: string;
  graduationYear: number;
  batchId?: string;
}) {
  return prisma.user.create({
    data: {
      email: params.email,
      passwordHash: params.passwordHash,
      universityId: params.universityId,
      profile: {
        create: {
          universityId: params.universityId,
          fullName: params.fullName,
          studentId: params.studentId,
          department: params.department,
          graduationYear: params.graduationYear,
          batchId: params.batchId,
        },
      },
    },
    include: { profile: true },
  });
}

export function markEmailVerified(userId: string) {
  return prisma.user.update({ where: { id: userId }, data: { status: 'EMAIL_VERIFIED' } });
}

export function updatePasswordHash(userId: string, passwordHash: string) {
  return prisma.user.update({ where: { id: userId }, data: { passwordHash, mustChangePassword: false } });
}

export function upsertEmailVerification(
  userId: string,
  codeHash: string,
  expiresAt: Date,
  plainCode?: string,
) {
  return prisma.emailVerification.upsert({
    where: { userId },
    update: { codeHash, expiresAt, attempts: 0, plainCode },
    create: { userId, codeHash, expiresAt, plainCode },
  });
}

export function findEmailVerificationByUserId(userId: string) {
  return prisma.emailVerification.findUnique({ where: { userId } });
}

export function incrementVerificationAttempts(userId: string) {
  return prisma.emailVerification.update({
    where: { userId },
    data: { attempts: { increment: 1 } },
  });
}

export function deleteEmailVerification(userId: string) {
  return prisma.emailVerification.deleteMany({ where: { userId } });
}

export function createPasswordReset(userId: string, tokenHash: string, expiresAt: Date, plainToken?: string) {
  return prisma.passwordReset.create({ data: { userId, tokenHash, expiresAt, plainToken } });
}

export function findPasswordResetByTokenHash(tokenHash: string) {
  return prisma.passwordReset.findUnique({ where: { tokenHash } });
}

export function markPasswordResetUsed(id: string) {
  return prisma.passwordReset.update({ where: { id }, data: { usedAt: new Date() } });
}
