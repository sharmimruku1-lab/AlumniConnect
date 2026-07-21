import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';

// Load .env.test BEFORE any src/ module (which reads process.env at import
// time via platform/config/env.ts) gets imported by a test file. Vitest runs
// setupFiles ahead of loading test files, so this ordering holds.
const here = path.dirname(fileURLToPath(import.meta.url));
config({ path: path.resolve(here, '../.env.test'), override: true });
