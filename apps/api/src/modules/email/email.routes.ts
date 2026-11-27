import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validateBody } from '../../middleware/validateBody.js';
import { getPreferences, updatePreferences } from './preferences.service.js';
import { readUnsubscribeToken } from './unsubscribeToken.js';

export const emailRouter = Router();

const prefsSchema = z.object({
  connections: z.boolean().optional(),
  referrals: z.boolean().optional(),
  messages: z.boolean().optional(),
  comments: z.boolean().optional(),
});

emailRouter.get('/me/email-preferences', requireAuth, asyncHandler(async (req, res) => {
  res.status(200).json({ data: await getPreferences(req.user!.sub) });
}));

emailRouter.patch('/me/email-preferences', requireAuth, validateBody(prefsSchema), asyncHandler(async (req, res) => {
  res.status(200).json({ data: await updatePreferences(req.user!.sub, req.body) });
}));

const LABEL = {
  connections: 'connection request',
  referrals: 'referral request',
  messages: 'unread message',
  comments: 'comment',
} as const;

/**
 * One-click unsubscribe from an email footer: no login needed; the signed token is the proof.
 * GET serves the link in the email body; POST serves the mail client's own "Unsubscribe"
 * button (RFC 8058 — we advertise `List-Unsubscribe-Post`, so it must be accepted).
 */
async function unsubscribe(req: Request, res: Response) {
  const parsed = typeof req.query.token === 'string' ? readUnsubscribeToken(req.query.token) : null;
  res.status(parsed ? 200 : 400).type('html');
  if (!parsed) {
    res.send(page('This link is not valid', 'The unsubscribe link is invalid or incomplete.'));
    return;
  }
  await updatePreferences(parsed.userId, { [parsed.category]: false });
  res.send(page('You have been unsubscribed', `You will no longer get ${LABEL[parsed.category]} emails. You can change this any time under Account settings.`));
}
emailRouter.get('/email/unsubscribe', asyncHandler(unsubscribe));
emailRouter.post('/email/unsubscribe', asyncHandler(unsubscribe));

function page(title: string, message: string) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
<body style="font-family:-apple-system,Segoe UI,Arial,sans-serif;background:#f4f6fb;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0">
<div style="background:#fff;padding:32px;border-radius:12px;max-width:420px;text-align:center"><h1 style="font-size:20px;margin:0 0 10px">${title}</h1><p style="color:#4b5563;margin:0">${message}</p></div></body></html>`;
}
