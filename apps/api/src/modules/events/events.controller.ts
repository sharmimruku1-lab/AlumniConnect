import type { Request, Response } from 'express';
import { ValidationError } from '../../platform/errors/AppError.js';
import * as eventsService from './events.service.js';
import type { CreateEventInput, ListEventsQueryInput, RsvpInput, UpdateEventInput } from './events.schema.js';
import { listEventsQuerySchema } from './events.schema.js';

function requireParam(req: Request, name: string): string {
  const value = req.params[name];
  if (!value) throw new ValidationError(`${name} param is required`);
  return value;
}

export async function listEventsHandler(req: Request, res: Response) {
  const query = listEventsQuerySchema.parse(req.query) as ListEventsQueryInput;
  const result = await eventsService.listEvents(query);
  res.status(200).json({ data: result.data, pageInfo: { nextCursor: result.nextCursor, hasMore: !!result.nextCursor } });
}

export async function getEventHandler(req: Request, res: Response) {
  const id = requireParam(req, 'id');
  const event = await eventsService.getEvent(req.user!.sub, id);
  res.status(200).json({ data: event });
}

export async function createEventHandler(req: Request, res: Response) {
  const event = await eventsService.createEvent(req.user!.sub, req.body as CreateEventInput);
  res.status(201).json({ data: event });
}

export async function updateEventHandler(req: Request, res: Response) {
  const id = requireParam(req, 'id');
  const event = await eventsService.updateEvent(req.user!.sub, id, req.body as UpdateEventInput);
  res.status(200).json({ data: event });
}

export async function deleteEventHandler(req: Request, res: Response) {
  const id = requireParam(req, 'id');
  await eventsService.deleteEvent(req.user!.sub, id);
  res.status(204).send();
}

export async function rsvpHandler(req: Request, res: Response) {
  const id = requireParam(req, 'id');
  const event = await eventsService.rsvp(req.user!.sub, id, req.body as RsvpInput);
  res.status(200).json({ data: event });
}

export async function listAttendeesHandler(req: Request, res: Response) {
  const id = requireParam(req, 'id');
  const attendees = await eventsService.listAttendees(id);
  res.status(200).json({ data: attendees });
}
