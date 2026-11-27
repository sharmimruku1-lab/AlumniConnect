import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';

// Load .env.test BEFORE any src/ module (which reads process.env at import
// time via platform/config/env.ts) gets imported by a test file. Vitest runs
// setupFiles ahead of loading test files, so this ordering holds.
const here = path.dirname(fileURLToPath(import.meta.url));
config({ path: path.resolve(here, '../.env.test'), override: true });

// The app defaults to a huge login limit for development; the rate-limit tests
// (and the rest of the suite's assumptions) run against the strict production-style value.
process.env.LOGIN_RATE_LIMIT_PER_IP = '5';
process.env.LOGIN_RATE_LIMIT_PER_EMAIL = '5';

// SAFETY: the app also loads apps/api/.env, which may hold real SMTP credentials.
// Tests must NEVER send real email: force the console mailer and clear any redirect.
process.env.EMAIL_PROVIDER = 'console';
process.env.MAIL_DEV_REDIRECT = ''; // empty, NOT deleted: a deleted var would be re-read from .env
process.env.SMTP_HOST = '';
process.env.SMTP_PASS = '';
process.env.APP_URL = 'http://app.test';
process.env.API_URL = 'http://api.test';
process.env.MESSAGE_EMAIL_DELAY_MINUTES = '0'; // tests call emailIfStillUnread directly
