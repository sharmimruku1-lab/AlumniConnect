# Local Database Setup

AlumniConnect uses **PostgreSQL** (via Prisma) and **Redis**, both running
locally. This document is the exact, copy-pasteable version of what §7 of
[GUIDE.md](GUIDE.md) describes.

## Prerequisites

Postgres and Redis installed and running:

```bash
brew install postgresql redis   # macOS, if not already installed
brew services list               # both should show "started"
```

If either shows stopped: `brew services start postgresql` /
`brew services start redis`.

## 1. Create a dedicated role and databases (one-time)

Don't reuse your OS superuser role or dump into the default `postgres`
database — this machine may have other projects' databases on the same
Postgres instance. Give this project its own role and two databases (one for
development, one for automated tests, kept separate so running tests never
touches your dev data):

```bash
# generate a random password for local dev use
openssl rand -hex 16
# → copy the output, you'll use it as <password> below

psql -d postgres <<'SQL'
CREATE ROLE alumniconnect_app WITH LOGIN PASSWORD '<password>' CREATEDB;
CREATE DATABASE alumniconnect_dev  OWNER alumniconnect_app;
CREATE DATABASE alumniconnect_test OWNER alumniconnect_app;
SQL
```

(`CREATEDB` is required because Prisma's migration diffing creates a
temporary "shadow database" — see
[the Prisma docs](https://pris.ly/d/migrate-shadow) if you're curious why.)

Verify it worked:

```bash
psql -l | grep alumniconnect
# should list both alumniconnect_dev and alumniconnect_test, owned by alumniconnect_app
```

## 2. Configure environment files

```bash
cd apps/api
cp .env.example .env
cp .env.example .env.test
```

Edit both, replacing `CHANGE_ME` with the password you generated, and secrets
with your own random strings (`openssl rand -hex 32` works well). Point
`.env`'s `DATABASE_URL` at `alumniconnect_dev`, and `.env.test`'s at
`alumniconnect_test`. Give `.env.test` a **separate** `REDIS_URL` database
index too (e.g. `redis://localhost:6379/1` vs `/0` for dev) so tests never
share Redis state with your dev session, and set `BCRYPT_COST` lower in
`.env.test` (e.g. `4` instead of `12`) — bcrypt is deliberately slow, and
that adds up across a test suite that hashes many passwords.

**Never commit `.env` or `.env.test`** — they're already in `.gitignore`.

### Seeing verification codes without reading server logs

By default, verification codes and password-reset tokens are only ever
visible in the server's terminal output (see [GUIDE.md](GUIDE.md) §7.3).
If you'd rather see them directly in a DB browser (TablePlus, Prisma
Studio), set in `.env`:

```
EXPOSE_PLAINTEXT_SECRETS="true"
```

This adds a plaintext `plainCode`/`plainToken` column alongside the hash —
the hash is still what verification actually checks, this is purely for
convenience. **Leave it `"false"` (the default) unless you're actively doing
this** — the app refuses to boot if it's `"true"` while `NODE_ENV=production`,
but that check only exists as a last-resort safety net, not a reason to
leave it on casually.

## 3. Run migrations and seed data

```bash
cd apps/api
npx prisma migrate dev --name init   # creates all tables in alumniconnect_dev
npx prisma db seed                    # fills in demo data
```

The seed script (`prisma/seed.ts`) creates:

- One `University` row (Daffodil International University)
- The four default departments (Computer Science, Business, Design, Mechanical Eng.)
- About 20 alumni with profiles and skills, all with password **`Password123!`** and
  already verified and approved, so you can log in immediately. The main demo user is
  **`amara.okafor@diu.edu.bd`** (with a full career history); two Computer Science users,
  `tariq.nasser@diu.edu.bd` and `zainab.ahmed@diu.edu.bd`, are left **pending approval** on purpose
- Two admins, same password: **`admin@diu.edu.bd`** (super admin: departments and admins only, no user work) and
  **`cs.admin@diu.edu.bd`** (Computer Science department admin: approves and manages Computer Science people). The
  other three departments have no admin yet, which the Departments tab flags
- A batch for every department and graduation year among the demo users (numbered year − 1970, so 2020 is the
  "50th batch"), with each demo user placed in theirs; Amara moderates the Computer Science 50th batch

Apply the same migrations to the test database (seeding isn't needed there —
tests create their own data and truncate between runs):

```bash
DATABASE_URL="postgresql://alumniconnect_app:<password>@localhost:5432/alumniconnect_test" \
  npx prisma migrate deploy
```

## 4. Useful commands

```bash
npx prisma studio          # opens a browser GUI to view/edit data directly
npx prisma migrate dev     # after changing schema.prisma, creates + applies a new migration
npx prisma migrate reset   # ⚠️ drops everything in the dev DB, re-migrates, re-seeds — use to get back to a clean slate
```

Or via the npm scripts in `apps/api/package.json`:
`db:studio`, `db:migrate`, `db:seed`, `db:reset`.

## 5. Keeping every database up to date

Database changes are **Prisma migrations**: one folder per change in `apps/api/prisma/migrations/`, each holding a
plain `migration.sql`. They are committed to Git with the code that needs them, so a `git pull` brings the
migration along with the code. Prisma records which ones a database already has (table `_prisma_migrations`) and
only ever applies the missing ones, in order, once each. Applying never drops your data.

**After you pull, nothing to remember:**

| You run | It first applies pending migrations to |
|---|---|
| `npm run dev:api` | your dev database (`apps/api/.env`) |
| `npm test` | the test database (`apps/api/.env.test`) |
| `npm run db:update` (project root) | both, by hand |

All three use `apps/api/scripts/migrate.mjs`, which runs `prisma migrate deploy` against the database in the given
env file. `npm run db:status -w apps/api` shows what's applied. To run it completely by hand (for a server, say):

```bash
cd apps/api
DATABASE_URL="postgresql://…" npx prisma migrate deploy
```

Each `migration.sql` is plain PostgreSQL, so in an emergency it can also be run on its own with
`psql "$DATABASE_URL" -f prisma/migrations/<folder>/migration.sql`. If you do that, tell Prisma it's done with
`npx prisma migrate resolve --applied <folder>`, or the next `migrate deploy` will try to run it again.

**When you change the schema yourself:**

1. Edit `prisma/schema.prisma`.
2. `npx prisma migrate dev --name what_changed` (inside `apps/api`). It writes `prisma/migrations/<timestamp>_what_changed/migration.sql` and applies it to your dev database.
3. If existing rows need converting (a column that replaces another, data that moves), **add that SQL to the same
   `migration.sql`**, between the "create" and the "drop" steps, so schema and data change together for everyone.
   `20261128090000_add_batches_and_moderators` is a worked example: it creates the batch tables, turns old free-text
   batch values into real batches, moves posts out of the retired year-based feeds, and only then drops the old column.
4. Try it on a copy first if it touches real data: `pg_dump` your dev database, restore it into a scratch database,
   and run `DATABASE_URL=<scratch> npx prisma migrate deploy` against it.
5. Commit the migration folder with the code. Never edit a migration that others may already have applied; add a new one.

`npx prisma migrate dev` may offer to **reset** the database if your local history doesn't match the folder (for
example after editing an old migration). Say no unless losing your dev data is fine; `migrate deploy` never resets.

## Inspecting the database directly

```bash
psql -d alumniconnect_dev -c '\dt'                          # list tables
psql -d alumniconnect_dev -c 'SELECT email FROM "User";'    # any query you like
```

## Why two databases

Running the automated test suite (`npm test` in `apps/api`) truncates tables
between every test for isolation. If tests ran against `alumniconnect_dev`,
every test run would wipe out whatever demo data you were looking at in the
browser. Keeping them fully separate means you can run tests and browse the
app at the same time without either interfering with the other.
