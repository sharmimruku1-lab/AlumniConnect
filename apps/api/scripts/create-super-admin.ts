/**
 * One-time bootstrap for the first super admin. There is deliberately no
 * HTTP route or UI for this — the highest-privilege account is created by
 * someone with shell access to the server.
 *
 *   npm run admin:create-super -- --email you@uni.edu --name "Your Name"
 *   SUPER_ADMIN_PASSWORD=... npm run admin:create-super -- --email ... --name ...
 *
 * Without SUPER_ADMIN_PASSWORD a strong password is generated and printed
 * once. The account is not forced to change it, so choose/rotate it yourself.
 */
import { randomBytes } from 'node:crypto';
import { createSuperAdmin } from '../src/modules/admin/admins.service.js';
import { prisma } from '../src/platform/prisma/client.js';
import { redis } from '../src/platform/redis/client.js';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const email = arg('email')?.trim().toLowerCase();
  const name = arg('name')?.trim();
  if (!email || !name) {
    console.error('Usage: npm run admin:create-super -- --email <email> --name "<full name>"');
    process.exit(1);
  }
  const provided = process.env.SUPER_ADMIN_PASSWORD;
  const password = provided && provided.length >= 8 ? provided : randomBytes(12).toString('base64url');

  const admin = await createSuperAdmin({ email, name, password });
  console.log(`Created SUPER_ADMIN ${admin.email}`);
  if (!provided) console.log(`Generated password (shown once): ${password}`);
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await redis.quit(); // imported transitively; its open connection would keep the process alive
  });
