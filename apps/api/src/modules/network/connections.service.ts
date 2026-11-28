import { avatarFor } from '../../platform/avatar.js';
import { batchLabel } from '../../platform/batchLabel.js';
import { prisma } from '../../platform/prisma/client.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../platform/errors/AppError.js';
import { notify } from '../notifications/notifications.service.js';
import { emailConnectionAccepted, emailConnectionRequest } from '../email/social.js';
import * as repo from './connections.repository.js';
import type { DiscoverQueryInput } from './connections.schema.js';

async function displayName(userId: string): Promise<string> {
  const profile = await prisma.alumniProfile.findUnique({ where: { userId }, select: { fullName: true } });
  return profile?.fullName ?? 'Someone';
}

type DisplayStatus = 'none' | 'requested' | 'incoming' | 'connected';

function toPersonView(user: {
  id: string;
  profile: {
    fullName: string;
    avatarUrl: string | null;
    department: string;
    graduationYear: number;
    jobTitle: string | null;
    currentCompany: string | null;
    batch: { number: number } | null;
  } | null;
}) {
  return {
    id: user.id,
    name: user.profile?.fullName ?? '',
    title: user.profile?.jobTitle
      ? `${user.profile.jobTitle}${user.profile.currentCompany ? ` @ ${user.profile.currentCompany}` : ''}`
      : (user.profile?.currentCompany ?? ''),
    department: user.profile?.department ?? '',
    gradYear: user.profile ? String(user.profile.graduationYear) : '',
    batch: user.profile?.batch ? batchLabel(user.profile.batch.number) : null,
    avatar: avatarFor(user.id, user.profile?.fullName, user.profile?.avatarUrl),
  };
}

export async function discover(currentUserId: string, universityId: string, input: DiscoverQueryInput) {
  const { users, hasMore } = await repo.listDiscoverCandidates({
    currentUserId,
    universityId,
    cursor: input.cursor,
    limit: input.limit,
    department: input.department,
    gradYear: input.gradYear,
    batchId: input.batchId,
  });

  // One query for all of the caller's connections (any status, either
  // direction), instead of one lookup per candidate — avoids N+1.
  const myConnections = await prisma.connection.findMany({
    where: { OR: [{ requesterId: currentUserId }, { addresseeId: currentUserId }] },
    select: { requesterId: true, addresseeId: true, status: true },
  });
  const statusByOtherUserId = new Map<string, DisplayStatus>();
  for (const c of myConnections) {
    const otherId = c.requesterId === currentUserId ? c.addresseeId : c.requesterId;
    if (c.status === 'ACCEPTED') statusByOtherUserId.set(otherId, 'connected');
    else if (c.status === 'PENDING') {
      statusByOtherUserId.set(otherId, c.requesterId === currentUserId ? 'requested' : 'incoming');
    }
    // REJECTED connections leave no status — they can be re-requested (see sendRequest).
  }

  const data = users.map((u) => ({
    ...toPersonView(u),
    status: statusByOtherUserId.get(u.id) ?? ('none' as DisplayStatus),
  }));

  return { data, nextCursor: hasMore ? users[users.length - 1]!.id : null };
}

export async function sendRequest(requesterId: string, addresseeId: string) {
  if (requesterId === addresseeId) {
    throw new ValidationError('You cannot connect with yourself');
  }

  const existing = await repo.findConnectionBetween(requesterId, addresseeId);
  if (existing) {
    if (existing.status === 'PENDING') throw new ConflictError('A connection request already exists');
    if (existing.status === 'ACCEPTED') throw new ConflictError('You are already connected');
    // REJECTED: allow a fresh request by replacing the old row, since the
    // unique pair index would otherwise block it forever.
    await repo.deleteConnection(existing.id);
  }

  const connection = await repo.createConnectionRequest(requesterId, addresseeId);
  const name = await displayName(requesterId);
  await notify(addresseeId, 'CONNECTION_REQUEST', `${name} sent you a connection request`, '/app/network');
  await emailConnectionRequest(addresseeId, name);
  return connection;
}

async function assertIsAddressee(connectionId: string, userId: string) {
  const connection = await repo.findConnectionById(connectionId);
  if (!connection) throw new NotFoundError('Connection request not found');
  if (connection.addresseeId !== userId) throw new ForbiddenError();
  return connection;
}

export async function respondToRequest(userId: string, connectionId: string, status: 'ACCEPTED' | 'REJECTED') {
  const connection = await assertIsAddressee(connectionId, userId);
  if (connection.status !== 'PENDING') {
    throw new ConflictError('This request has already been responded to');
  }
  const updated = await repo.updateConnectionStatus(connectionId, status);
  if (status === 'ACCEPTED') {
    const name = await displayName(userId);
    await notify(connection.requesterId, 'CONNECTION_ACCEPTED', `${name} accepted your connection request`, '/app/network');
    await emailConnectionAccepted(connection.requesterId, name);
  }
  return updated;
}

/** Either party (requester or addressee) may remove a connection or cancel a pending request. */
export async function removeConnection(userId: string, connectionId: string) {
  const connection = await repo.findConnectionById(connectionId);
  if (!connection) throw new NotFoundError('Connection not found');
  if (connection.requesterId !== userId && connection.addresseeId !== userId) {
    throw new ForbiddenError();
  }
  await repo.deleteConnection(connectionId);
}

export async function listIncomingRequests(userId: string) {
  const requests = await repo.listIncomingRequests(userId);
  return Promise.all(
    requests.map(async (r) => ({
      ...toPersonView(r.requester), // .id here is the REQUESTER's user id
      connectionId: r.id, // the id respondToRequest/removeConnection take
      mutual: await repo.countMutualConnections(userId, r.requesterId),
    })),
  );
}

export async function listConnections(userId: string) {
  const users = await repo.listAcceptedConnections(userId);
  return users.map((u) => toPersonView(u));
}
