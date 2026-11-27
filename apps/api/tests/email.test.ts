import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { env } from '../src/platform/config/env.js';
import { applyRedirect } from '../src/platform/mailer/transport.js';
import { runDailyDigest } from '../src/modules/email/applicants.js';
import { emailIfStillUnread } from '../src/modules/email/social.js';
import { msUntilNextRun } from '../src/modules/email/scheduler.js';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';
import {
  buildAgent, createAdminFixture, ensureUniversity, flushRedis, latestMailTo, mailsTo, registerVerifiedUser,
  tokenFromMail, truncateAll,
} from './helpers.js';

const agent = buildAgent();
const mk = (name: string, dept: string, n: string) => ({ name, email: `${n}@diu.edu.bd`, department: dept, gradYear: '2020', password: 'password123' });
const auth = (u: { accessToken: string }) => ({ Authorization: `Bearer ${u.accessToken}` });

async function connect(a: { accessToken: string }, b: { userId: string; accessToken: string }) {
  const created = await agent.post('/api/v1/connections').set(auth(a)).send({ addresseeId: b.userId });
  await agent.patch(`/api/v1/connections/${created.body.data.id}`).set(auth(b)).send({ status: 'ACCEPTED' });
}

describe('email', () => {
  beforeEach(async () => {
    await truncateAll();
    await flushRedis();
    await ensureUniversity();
  });
  afterAll(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

  // ---------------------------------------------------------------- account emails
  it('sign-up sends a verification code; "resend" is limited to one email per address per minute', async () => {
    await agent.post('/api/v1/auth/register').send(mk('New Person', 'Design', 'newbie'));
    const first = mailsTo('newbie@diu.edu.bd');
    expect(first).toHaveLength(1);
    expect(first[0]!.subject).toMatch(/Your verification code: \d{6}/);
    expect(first[0]!.text).toMatch(/\d{6}/);
    expect(first[0]!.html).toContain('Daffodil International University');

    expect((await agent.post('/api/v1/auth/resend-verification').send({ email: 'newbie@diu.edu.bd' })).status).toBe(204);
    expect(mailsTo('newbie@diu.edu.bd')).toHaveLength(2); // the first resend goes out
    expect((await agent.post('/api/v1/auth/resend-verification').send({ email: 'newbie@diu.edu.bd' })).status).toBe(204);
    expect(mailsTo('newbie@diu.edu.bd')).toHaveLength(2); // the second, within a minute, is silently skipped
  });

  it('forgot-password emails a working reset link, says nothing for unknown addresses, and is rate-limited', async () => {
    await registerVerifiedUser(agent, mk('Reset Me', 'Design', 'resetme'));
    const before = mailsTo('resetme@diu.edu.bd').length;

    expect((await agent.post('/api/v1/auth/forgot-password').send({ email: 'nobody@diu.edu.bd' })).status).toBe(204);
    expect(mailsTo('nobody@diu.edu.bd')).toHaveLength(0); // no email, and no hint the account doesn't exist

    expect((await agent.post('/api/v1/auth/forgot-password').send({ email: 'resetme@diu.edu.bd' })).status).toBe(204);
    const mail = latestMailTo('resetme@diu.edu.bd', 'Reset your password')!;
    expect(mail.text).toContain('http://app.test/reset-password?token=');
    expect(mailsTo('resetme@diu.edu.bd')).toHaveLength(before + 1);

    await agent.post('/api/v1/auth/forgot-password').send({ email: 'resetme@diu.edu.bd' });
    expect(mailsTo('resetme@diu.edu.bd')).toHaveLength(before + 1); // second request within a minute: nothing new

    const reset = await agent.post('/api/v1/auth/reset-password').send({ token: tokenFromMail(mail), newPassword: 'Brand-new-1' });
    expect(reset.status).toBe(204);
  });

  it('approval decisions email the person, and never include the reason', async () => {
    const admin = await createAdminFixture('DEPT_ADMIN', 'Design', 'da@diu.edu.bd');
    const a = await registerVerifiedUser(agent, mk('Ann Applicant', 'Design', 'ann'), { approve: false });
    const b = await registerVerifiedUser(agent, mk('Bob Applicant', 'Design', 'bob'), { approve: false });

    await agent.post(`/api/v1/admin/verification-queue/${a.userId}/approve`).set(admin.auth);
    expect(latestMailTo('ann@diu.edu.bd', 'approved')!.text).toContain('approved');

    await agent.post(`/api/v1/admin/verification-queue/${b.userId}/reject`).set(admin.auth);
    expect(latestMailTo('bob@diu.edu.bd', "wasn't approved")).toBeDefined();

    await agent.post(`/api/v1/admin/users/${a.userId}/suspend`).set(admin.auth).send({ reason: 'secret internal reason' });
    const suspended = latestMailTo('ann@diu.edu.bd', 'suspended')!;
    expect(suspended).toBeDefined();
    expect(suspended.text + suspended.html).not.toContain('secret internal reason');

    await agent.post(`/api/v1/admin/users/${a.userId}/reactivate`).set(admin.auth).send({ note: 'private note' });
    const back = latestMailTo('ann@diu.edu.bd', 'active again')!;
    expect(back).toBeDefined();
    expect(back.text + back.html).not.toContain('private note');
  });

  it('department admins are emailed when an applicant finishes verifying — first one at once, then at most once an hour — plus a daily reminder', async () => {
    await createAdminFixture('DEPT_ADMIN', 'Design', 'da1@diu.edu.bd');
    await createAdminFixture('DEPT_ADMIN', 'Design', 'da2@diu.edu.bd'); // several admins: all are told
    await createAdminFixture('DEPT_ADMIN', 'Business', 'ba@diu.edu.bd');

    await registerVerifiedUser(agent, mk('One', 'Design', 'one'), { approve: false });
    for (const admin of ['da1@diu.edu.bd', 'da2@diu.edu.bd']) {
      expect(mailsTo(admin)).toHaveLength(1);
      expect(mailsTo(admin)[0]!.subject).toContain('1 person is waiting for approval in Design');
    }
    expect(mailsTo('ba@diu.edu.bd')).toHaveLength(0); // another department's admin is not bothered

    await registerVerifiedUser(agent, mk('Two', 'Design', 'two'), { approve: false });
    expect(mailsTo('da1@diu.edu.bd')).toHaveLength(1); // throttled within the hour

    await runDailyDigest('2026-01-01');
    const daily = latestMailTo('da1@diu.edu.bd', 'waiting')!;
    expect(daily.subject).toContain('2 people are waiting for approval in Design');
    expect(mailsTo('da1@diu.edu.bd')).toHaveLength(2);
    expect(mailsTo('ba@diu.edu.bd')).toHaveLength(0); // nobody pending in Business, nothing sent

    await runDailyDigest('2026-01-01'); // same day again: no duplicate
    expect(mailsTo('da1@diu.edu.bd')).toHaveLength(2);
  });

  // ---------------------------------------------------------------- social emails
  it('a connection request and its acceptance are emailed, with an unsubscribe link that works', async () => {
    const a = await registerVerifiedUser(agent, mk('Req Uester', 'Design', 'req'));
    const b = await registerVerifiedUser(agent, mk('Add Ressee', 'Design', 'addr'));
    const created = await agent.post('/api/v1/connections').set(auth(a)).send({ addresseeId: b.userId });

    const request = latestMailTo('addr@diu.edu.bd', 'wants to connect')!;
    expect(request).toBeDefined();
    expect(request.html).toContain('Unsubscribe');
    const unsubscribeUrl = request.text.match(/(http:\/\/api\.test\/api\/v1\/email\/unsubscribe\?token=\S+)/)![1]!;

    await agent.patch(`/api/v1/connections/${created.body.data.id}`).set(auth(b)).send({ status: 'ACCEPTED' });
    expect(latestMailTo('req@diu.edu.bd', 'accepted your connection')).toBeDefined();

    // one click on the link in the email turns that category off, no login needed
    const page = await agent.get(unsubscribeUrl.replace('http://api.test', ''));
    expect(page.status).toBe(200);
    expect(page.text).toContain('unsubscribed');
    expect((await agent.get('/api/v1/me/email-preferences').set(auth(b))).body.data.connections).toBe(false);
    expect((await agent.get('/api/v1/email/unsubscribe?token=garbage')).status).toBe(400);
    // Mail clients' own "Unsubscribe" button POSTs to the same URL (RFC 8058).
    await agent.patch('/api/v1/me/email-preferences').set(auth(b)).send({ connections: true });
    const viaPost = await agent.post(unsubscribeUrl.replace('http://api.test', ''));
    expect(viaPost.status).toBe(200);
    expect((await agent.get('/api/v1/me/email-preferences').set(auth(b))).body.data.connections).toBe(false);
    expect((await agent.post('/api/v1/email/unsubscribe?token=garbage')).status).toBe(400);

    const c = await registerVerifiedUser(agent, mk('Another One', 'Design', 'another'));
    await agent.post('/api/v1/connections').set(auth(c)).send({ addresseeId: b.userId });
    expect(mailsTo('addr@diu.edu.bd').filter((m) => m.subject.includes('wants to connect'))).toHaveLength(1); // opted out: no second email
  });

  it('members control their email preferences; referral emails respect them', async () => {
    const poster = await registerVerifiedUser(agent, mk('Job Poster', 'Design', 'poster'));
    const seeker = await registerVerifiedUser(agent, mk('Job Seeker', 'Design', 'seeker'));
    expect((await agent.get('/api/v1/me/email-preferences').set(auth(poster))).body.data).toEqual({ connections: true, referrals: true, messages: true, comments: false });

    const job = await agent.post('/api/v1/jobs').set(auth(poster)).send({ title: 'Engineer', company: 'Acme', type: 'FULL_TIME', description: 'Build.' });
    await agent.post(`/api/v1/jobs/${job.body.data.id}/referral-request`).set(auth(seeker)).send({ message: 'please' });
    expect(latestMailTo('poster@diu.edu.bd', 'referral')!.subject).toContain('Job Seeker asked for a referral to "Engineer"');

    const patched = await agent.patch('/api/v1/me/email-preferences').set(auth(poster)).send({ referrals: false });
    expect(patched.body.data.referrals).toBe(false);
    const job2 = await agent.post('/api/v1/jobs').set(auth(poster)).send({ title: 'Designer', company: 'Acme', type: 'FULL_TIME', description: 'Draw.' });
    await agent.post(`/api/v1/jobs/${job2.body.data.id}/referral-request`).set(auth(seeker)).send({ message: 'please' });
    expect(mailsTo('poster@diu.edu.bd').filter((m) => m.subject.includes('referral'))).toHaveLength(1);
  });

  it('comment emails are off by default; when on, at most one per post per hour', async () => {
    const author = await registerVerifiedUser(agent, mk('Post Author', 'Design', 'author'));
    const fan = await registerVerifiedUser(agent, mk('Fan', 'Design', 'fan'));
    const community = (await agent.get('/api/v1/communities/mine').set(auth(author))).body.data.department.id;
    const post = await agent.post(`/api/v1/communities/${community}/posts`).set(auth(author)).send({ text: 'hello' });
    const comment = () => agent.post(`/api/v1/posts/${post.body.data.id}/comments`).set(auth(fan)).send({ text: 'nice' });

    await comment();
    expect(mailsTo('author@diu.edu.bd').filter((m) => m.subject.includes('commented'))).toHaveLength(0); // default off

    await agent.patch('/api/v1/me/email-preferences').set(auth(author)).send({ comments: true });
    await comment();
    await comment();
    expect(mailsTo('author@diu.edu.bd').filter((m) => m.subject.includes('commented'))).toHaveLength(1);
  });

  it('an unread chat message is emailed once (after the delay), but not if the recipient has opened the thread', async () => {
    const a = await registerVerifiedUser(agent, mk('Chatty A', 'Design', 'chata'));
    const b = await registerVerifiedUser(agent, mk('Chatty B', 'Design', 'chatb'));
    await connect(a, b);
    const conv = (await agent.post('/api/v1/conversations').set(auth(a)).send({ recipientId: b.userId })).body.data.id;
    const send = async (token: { accessToken: string }, text: string) =>
      (await agent.post(`/api/v1/conversations/${conv}/messages`).set(auth(token)).send({ text })).body.data.id as string;

    const m1 = await send(a, 'hello');
    await emailIfStillUnread(m1); // the delay elapsed and B never opened the thread
    expect(latestMailTo('chatb@diu.edu.bd', 'sent you a message')).toBeDefined();
    const countAfterFirst = mailsTo('chatb@diu.edu.bd').length;

    const m2 = await send(a, 'you there?');
    await emailIfStillUnread(m2);
    expect(mailsTo('chatb@diu.edu.bd')).toHaveLength(countAfterFirst); // at most one per conversation per hour

    // fresh conversation state: B opens the thread, so a later message that is already seen is not emailed
    await flushRedis();
    await agent.get(`/api/v1/conversations/${conv}/messages`).set(auth(b)); // marks read
    const m3 = await send(a, 'still there?');
    await new Promise((r) => setTimeout(r, 15));
    await agent.get(`/api/v1/conversations/${conv}/messages`).set(auth(b)); // reads m3 too
    await emailIfStillUnread(m3);
    expect(mailsTo('chatb@diu.edu.bd')).toHaveLength(countAfterFirst);
  });

  it('admin accounts get no social email and have no email preferences', async () => {
    const admin = await createAdminFixture('DEPT_ADMIN', 'Design', 'da@diu.edu.bd');
    const res = await agent.get('/api/v1/me/email-preferences').set(admin.auth);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ADMIN_ONLY');
  });

  // ---------------------------------------------------------------- plumbing
  it('MAIL_DEV_REDIRECT sends everything to one address and keeps the intended recipient in the subject', () => {
    const msg = { to: 'real.person@diu.edu.bd', subject: 'Hello', html: '<p>x</p>', text: 'x' };
    expect(applyRedirect(msg)).toEqual(msg); // off in tests
    const e = env as { MAIL_DEV_REDIRECT?: string };
    e.MAIL_DEV_REDIRECT = 'me@example.com';
    try {
      expect(applyRedirect(msg)).toMatchObject({ to: 'me@example.com', subject: '[to: real.person@diu.edu.bd] Hello' });
    } finally {
      e.MAIL_DEV_REDIRECT = undefined;
    }
  });

  it('the daily reminder is scheduled for the configured hour in the configured time zone', () => {
    // 2026-01-01 02:00:00 UTC is 08:00 in Asia/Dhaka (UTC+6): the next 08:00 is exactly a day away
    expect(msUntilNextRun(8, 'Asia/Dhaka', new Date('2026-01-01T02:00:00Z'))).toBe(24 * 3600_000);
    // an hour earlier, it is one hour away
    expect(msUntilNextRun(8, 'Asia/Dhaka', new Date('2026-01-01T01:00:00Z'))).toBe(3600_000);
  });
});
