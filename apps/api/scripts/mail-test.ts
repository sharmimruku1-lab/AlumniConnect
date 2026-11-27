/**
 * Sends ONE real test email through the configured SMTP account and reports
 * exactly what happened, so you can check Gmail credentials without
 * triggering a real flow.
 *
 *   npm run mail:test            # goes to MAIL_DEV_REDIRECT, or to SMTP_USER if no redirect is set
 *   npm run mail:test -- me@x.com
 *
 * Never prints the password.
 */
import { env } from '../src/platform/config/env.js';
import { render } from '../src/platform/mailer/templates.js';
import { sendNowOrThrow } from '../src/platform/mailer/transport.js';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';

async function main() {
  if (env.EMAIL_PROVIDER !== 'smtp') {
    console.error('EMAIL_PROVIDER is "console", so nothing would really be sent. Set EMAIL_PROVIDER="smtp" in apps/api/.env.');
    process.exit(1);
  }
  const to = process.argv[2] ?? env.MAIL_DEV_REDIRECT ?? env.SMTP_USER!;
  console.log(`SMTP: ${env.SMTP_HOST}:${env.SMTP_PORT} as ${env.SMTP_USER}`);
  console.log(`From: ${env.MAIL_FROM ?? env.SMTP_USER}`);
  console.log(`To:   ${to}${env.MAIL_DEV_REDIRECT ? '  (MAIL_DEV_REDIRECT is on, so all email goes here)' : ''}`);

  const { html, text } = render('AlumniConnect', {
    heading: 'Email is working',
    paragraphs: ['This is a test message from your AlumniConnect API. If you can read this, real email delivery is set up correctly.'],
    cta: { label: 'Open AlumniConnect', url: env.APP_URL },
  });
  await sendNowOrThrow({ to, subject: 'AlumniConnect test email', html, text });
  console.log('✔ Connected and sent. Check the inbox (and the spam folder the first time).');
}

main()
  .catch((err: Error & { code?: string; responseCode?: number }) => {
    console.error(`✖ Sending failed: ${err.message}${err.code ? ` [${err.code}]` : ''}`);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });
