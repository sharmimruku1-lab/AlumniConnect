import { prisma } from '../../platform/prisma/client.js';

const PUBLIC_PROFILE_SELECT = {
  id: true,
  profile: {
    select: {
      fullName: true,
      avatarUrl: true,
      department: true,
      graduationYear: true,
      jobTitle: true,
      currentCompany: true,
      batch: { select: { number: true } },
    },
  },
} as const;

/**
 * Alumni directory for the Discover tab — other EMAIL_VERIFIED users in the
 * same university, cursor-paginated (architecture §6.1: cursor, not offset,
 * so results stay stable as new users register between page loads).
 */
export async function listDiscoverCandidates(params: {
  currentUserId: string;
  universityId: string;
  cursor?: string;
  limit: number;
  department?: string;
  gradYear?: number;
  batchId?: string;
}) {
  const profileFilter = {
    ...(params.department ? { department: params.department } : {}),
    ...(params.gradYear ? { graduationYear: params.gradYear } : {}),
    ...(params.batchId ? { batchId: params.batchId } : {}),
  };

  const users = await prisma.user.findMany({
    where: {
      universityId: params.universityId,
      role: 'ALUMNI', // admins are not part of the alumni directory
      status: 'EMAIL_VERIFIED',
      reviewedAt: { not: null }, // only admin-approved alumni appear in the directory
      id: { not: params.currentUserId },
      ...(Object.keys(profileFilter).length > 0 ? { profile: { is: profileFilter } } : {}),
    },
    select: PUBLIC_PROFILE_SELECT,
    orderBy: { id: 'asc' },
    take: params.limit + 1,
    ...(params.cursor ? { cursor: { id: params.cursor }, skip: 1 } : {}),
  });

  const hasMore = users.length > params.limit;
  return { users: hasMore ? users.slice(0, params.limit) : users, hasMore };
}

/** Finds any connection row between the two users, in either direction. */
export function findConnectionBetween(userA: string, userB: string) {
  return prisma.connection.findFirst({
    where: {
      OR: [
        { requesterId: userA, addresseeId: userB },
        { requesterId: userB, addresseeId: userA },
      ],
    },
  });
}

export function createConnectionRequest(requesterId: string, addresseeId: string) {
  return prisma.connection.create({ data: { requesterId, addresseeId } });
}

export function findConnectionById(id: string) {
  return prisma.connection.findUnique({ where: { id } });
}

export function updateConnectionStatus(id: string, status: 'ACCEPTED' | 'REJECTED') {
  return prisma.connection.update({ where: { id }, data: { status } });
}

export function deleteConnection(id: string) {
  return prisma.connection.delete({ where: { id } });
}

/** Incoming pending requests — the caller is always the addressee. */
export function listIncomingRequests(userId: string) {
  return prisma.connection.findMany({
    where: { addresseeId: userId, status: 'PENDING' },
    orderBy: { createdAt: 'desc' },
    include: { requester: { select: PUBLIC_PROFILE_SELECT } },
  });
}

/** Accepted connections in either direction, returning the OTHER user. */
export async function listAcceptedConnections(userId: string) {
  const rows = await prisma.connection.findMany({
    where: { status: 'ACCEPTED', OR: [{ requesterId: userId }, { addresseeId: userId }] },
    orderBy: { updatedAt: 'desc' },
    include: {
      requester: { select: PUBLIC_PROFILE_SELECT },
      addressee: { select: PUBLIC_PROFILE_SELECT },
    },
  });
  return rows.map((row) => (row.requesterId === userId ? row.addressee : row.requester));
}

/** The set of user ids userId has an ACCEPTED connection with. */
async function listConnectedUserIds(userId: string): Promise<Set<string>> {
  const rows = await prisma.connection.findMany({
    where: { status: 'ACCEPTED', OR: [{ requesterId: userId }, { addresseeId: userId }] },
    select: { requesterId: true, addresseeId: true },
  });
  return new Set(rows.map((r) => (r.requesterId === userId ? r.addresseeId : r.requesterId)));
}

/** Mutual-connection count between two users — fine at demo scale; revisit with SQL if it grows. */
export async function countMutualConnections(userA: string, userB: string): Promise<number> {
  const [a, b] = await Promise.all([listConnectedUserIds(userA), listConnectedUserIds(userB)]);
  let count = 0;
  for (const id of a) if (b.has(id)) count++;
  return count;
}
