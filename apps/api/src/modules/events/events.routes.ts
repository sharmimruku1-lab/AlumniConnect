import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validateBody } from '../../middleware/validateBody.js';
import {
  createEventHandler,
  deleteEventHandler,
  getEventHandler,
  listAttendeesHandler,
  listEventsHandler,
  rsvpHandler,
  updateEventHandler,
} from './events.controller.js';
import { createEventSchema, rsvpSchema, updateEventSchema } from './events.schema.js';

export const eventsRouter = Router();

eventsRouter.get('/events', requireAuth, asyncHandler(listEventsHandler));
eventsRouter.post('/events', requireAuth, validateBody(createEventSchema), asyncHandler(createEventHandler));
eventsRouter.get('/events/:id', requireAuth, asyncHandler(getEventHandler));
eventsRouter.patch('/events/:id', requireAuth, validateBody(updateEventSchema), asyncHandler(updateEventHandler));
eventsRouter.delete('/events/:id', requireAuth, asyncHandler(deleteEventHandler));
eventsRouter.post('/events/:id/rsvp', requireAuth, validateBody(rsvpSchema), asyncHandler(rsvpHandler));
eventsRouter.get('/events/:id/attendees', requireAuth, asyncHandler(listAttendeesHandler));
