/**
 * Applies any pending database migrations (apps/api/prisma/migrations) to the
 * database named in an env file. Safe to run any time: migrations that are
 * already applied are skipped (Prisma records them in _prisma_migrations), and
 * it never drops data. This is what keeps everyone's database in step after a
 * `git pull`: `npm run dev:api` runs it first, `npm test` runs it for the test
 * database, and `npm run db:update` runs both by hand.
 *
 *   node scripts/migrate.mjs .env            # the dev database
 *   node scripts/migrate.mjs .env.test       # the test database
 *   node scripts/migrate.mjs .env.test --if-present   # skip quietly if the file doesn't exist
 */
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { config } from 'dotenv';

const file = process.argv[2] ?? '.env';
if (!existsSync(file)) {
  if (process.argv.includes('--if-present')) process.exit(0);
  console.error(`[migrate] ${file} not found — copy .env.example to ${file} first (see docs/guides/DATABASE.md).`);
  process.exit(1);
}

config({ path: file, override: true });
const db = (process.env.DATABASE_URL ?? '').replace(/\/\/[^@]*@/, '//***@');
console.log(`[migrate] ${file}: applying pending migrations to ${db}`);

const result = spawnSync('npx', ['prisma', 'migrate', 'deploy'], {
  stdio: 'inherit',
  env: process.env,
  shell: process.platform === 'win32',
});
process.exit(result.status ?? 1);
