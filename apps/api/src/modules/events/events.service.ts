import { avatarFor } from '../../platform/avatar.js';
import { ForbiddenError, NotFoundError } from '../../platform/errors/AppError.js';
import * as repo from './events.repository.js';
import type { CreateEventInput, ListEventsQueryInput, RsvpInput, UpdateEventInput } from './events.schema.js';

function toPersonView(user: { id: string; profile: { fullName: string; avatarUrl: string | null } | null }) {
  return {
    id: user.id,
    name: user.profile?.fullName ?? '',
    avatar: avatarFor(user.id, user.profile?.fullName, user.profile?.avatarUrl),
  };
}

type EventWithDetails = NonNullable<Awaited<ReturnType<typeof repo.findEventById>>>;

function toEventView(event: EventWithDetails, myStatus?: 'GOING' | 'INTERESTED' | 'NOT_GOING' | null) {
  return {
    id: event.id,
    title: event.title,
    description: event.description,
    location: event.location,
    startAt: event.startAt,
    endAt: event.endAt,
    createdAt: event.createdAt,
    createdBy: toPersonView(event.createdBy),
    goingCount: event._count.rsvps,
    myStatus: myStatus ?? null,
  };
}

export async function listEvents(input: ListEventsQueryInput) {
  const { events, hasMore } = await repo.listEvents({ cursor: input.cursor, limit: input.limit });
  return { data: events.map((e) => toEventView(e)), nextCursor: hasMore ? events[events.length - 1]!.id : null };
}

export async function getEvent(userId: string, id: string) {
  const event = await repo.findEventById(id);
  if (!event) throw new NotFoundError('Event not found');
  const myRsvp = await repo.findMyRsvp(id, userId);
  return toEventView(event, myRsvp?.status);
}

export async function createEvent(createdById: string, input: CreateEventInput) {
  const event = await repo.createEvent(createdById, input);
  return toEventView(event);
}

async function assertOwner(id: string, userId: string) {
  const event = await repo.findEventById(id);
  if (!event) throw new NotFoundError('Event not found');
  if (event.createdById !== userId) throw new ForbiddenError();
  return event;
}

export async function updateEvent(userId: string, id: string, input: UpdateEventInput) {
  await assertOwner(id, userId);
  const event = await repo.updateEvent(id, input);
  return toEventView(event);
}

export async function deleteEvent(userId: string, id: string) {
  await assertOwner(id, userId);
  await repo.deleteEvent(id);
}

export async function rsvp(userId: string, eventId: string, input: RsvpInput) {
  const event = await repo.findEventById(eventId);
  if (!event) throw new NotFoundError('Event not found');
  await repo.upsertRsvp(eventId, userId, input.status);
  return getEvent(userId, eventId);
}

export async function listAttendees(eventId: string) {
  const event = await repo.findEventById(eventId);
  if (!event) throw new NotFoundError('Event not found');
  const attendees = await repo.listAttendees(eventId);
  return attendees.map((a) => toPersonView(a.user));
}
