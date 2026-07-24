import { prisma } from '../../platform/prisma/client.js';
import type { CreateEventInput, UpdateEventInput } from './events.schema.js';

const ORGANIZER_SELECT = {
  id: true,
  profile: { select: { fullName: true, avatarUrl: true } },
} as const;

export async function listEvents(params: { cursor?: string; limit: number }) {
  const events = await prisma.event.findMany({
    orderBy: { startAt: 'asc' },
    take: params.limit + 1,
    ...(params.cursor ? { cursor: { id: params.cursor }, skip: 1 } : {}),
    include: {
      createdBy: { select: ORGANIZER_SELECT },
      _count: { select: { rsvps: { where: { status: 'GOING' } } } },
    },
  });
  const hasMore = events.length > params.limit;
  return { events: hasMore ? events.slice(0, params.limit) : events, hasMore };
}

export function findEventById(id: string) {
  return prisma.event.findUnique({
    where: { id },
    include: {
      createdBy: { select: ORGANIZER_SELECT },
      _count: { select: { rsvps: { where: { status: 'GOING' } } } },
    },
  });
}

export function createEvent(createdById: string, input: CreateEventInput) {
  return prisma.event.create({
    data: { ...input, createdById },
    include: {
      createdBy: { select: ORGANIZER_SELECT },
      _count: { select: { rsvps: { where: { status: 'GOING' } } } },
    },
  });
}

export function updateEvent(id: string, input: UpdateEventInput) {
  return prisma.event.update({
    where: { id },
    data: input,
    include: {
      createdBy: { select: ORGANIZER_SELECT },
      _count: { select: { rsvps: { where: { status: 'GOING' } } } },
    },
  });
}

export function deleteEvent(id: string) {
  return prisma.event.delete({ where: { id } });
}

export function upsertRsvp(eventId: string, userId: string, status: 'GOING' | 'INTERESTED' | 'NOT_GOING') {
  return prisma.eventRsvp.upsert({
    where: { eventId_userId: { eventId, userId } },
    update: { status },
    create: { eventId, userId, status },
  });
}

export function findMyRsvp(eventId: string, userId: string) {
  return prisma.eventRsvp.findUnique({ where: { eventId_userId: { eventId, userId } } });
}

export function listAttendees(eventId: string) {
  return prisma.eventRsvp.findMany({
    where: { eventId, status: 'GOING' },
    orderBy: { createdAt: 'asc' },
    include: { user: { select: ORGANIZER_SELECT } },
  });
}
