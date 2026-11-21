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
