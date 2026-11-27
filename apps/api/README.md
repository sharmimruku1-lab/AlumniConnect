# @alumniconnect/api

The backend for AlumniConnect — currently covers **Auth** (Module 1) and
**Profile/Career/Skills** (Modules 2/3/4) from the SRS. See
[../../AlumniConnect_Architecture_v1.0.md](../../docs/architecture/AlumniConnect_Architecture_v1.0.md)
for the full intended system, and [docs/reference/API.md](../../docs/reference/API.md) for
the exact list of what's implemented.

## Stack

Node.js + Express + TypeScript, Prisma + PostgreSQL, Redis (refresh-token
rotation + rate limiting), Zod (validation), Vitest + Supertest (tests).

## First-time setup

1. Install dependencies from the **repo root** (this is an npm workspace):
   ```bash
   cd ../..
   npm install
   ```
2. Set up the database — see [docs/guides/DATABASE.md](../../docs/guides/DATABASE.md)
   for the exact commands (create role/databases, run migrations, seed demo
   data). Do this once per machine.
3. Copy the env template and fill in the values `docs/guides/DATABASE.md` gave you:
   ```bash
   cp .env.example .env
   cp .env.example .env.test   # then point DATABASE_URL/REDIS_URL at the test DB
   ```

## Running

```bash
npm run dev
```

Starts the API on `http://localhost:4000` with hot reload (`tsx watch`).
Requires Postgres and Redis running locally (`brew services list` should show
both `started`).

Email goes out over SMTP when `EMAIL_PROVIDER=smtp` (see `.env.example` and
§7.3 of `docs/guides/GUIDE.md`); with the default `console` provider the full
email text is printed to this terminal instead. `npm run mail:test` sends one
real test message to check your credentials.

## Testing

```bash
npm test          # runs once
npm run test:watch # watch mode
```

Runs against a **real** `alumniconnect_test` Postgres database and a separate
Redis DB index (never against mocks) — tables are truncated between tests,
not the whole database recreated, so it's fast. See `tests/setup.ts` and
`tests/helpers.ts` for the harness.

`tests/security.ownership.test.ts` specifically walks the six non-negotiable
security tests from the architecture doc's §17, explicitly marking (with
`it.skip`, not silent omission) the three that don't apply yet because their
modules (Admin, Communities, file uploads) don't exist.

## Other commands

```bash
npm run typecheck        # tsc --noEmit on src/, then again including tests/
npm run build              # compiles to dist/
npm run db:migrate          # create + apply a new migration (dev)
npm run db:migrate:deploy    # apply existing migrations only (no new ones)
npm run db:studio             # opens Prisma Studio — a GUI to browse/edit data
npm run db:seed                # re-seeds demo data
npm run db:reset                # drops everything, re-migrates, re-seeds
```

## Folder structure

```
src/
├── entrypoints/api.ts   ← starts the HTTP server
├── app.ts                ← wires together all middleware + routes
├── modules/
│   ├── auth/              ← register, login, verify-email, refresh, password reset
│   └── users/               ← profile (users.*), career entries (career.*), skills (skills.*)
├── platform/                 ← cross-cutting, no feature-specific logic
│   ├── auth/                  ← JWT signing/verifying, bcrypt, refresh-token rotation
│   ├── prisma/                  ← the shared Prisma client
│   ├── redis/                    ← the shared Redis client
│   ├── config/                    ← env var validation (fails fast on boot if misconfigured)
│   ├── logger/                     ← Pino, with credential redaction
│   ├── errors/                      ← the AppError hierarchy + the error-response envelope
│   ├── mailer/                       ← SMTP/console transport, templates, in-memory test outbox
│   └── throttle.ts                ← Redis "once per N seconds" helper
├── middleware/                        ← requireAuth, validateBody, rate limiters, requestId
└── health/                             ← GET /health (checks Postgres + Redis)
```

Each feature module follows the same internal layering:
`*.routes.ts` (URL → handler) → `*.controller.ts` (HTTP in/out) →
`*.service.ts` (business logic, ownership checks) → `*.repository.ts`
(the only layer that imports Prisma directly) → `*.schema.ts` (Zod
validation for that module's request bodies).

## Known simplifications (intentional, documented)

These are deliberate scope decisions for this build pass, not oversights —
each is explained where it lives in code, and in the architecture doc's
deviation list:

- No `packages/shared` — Zod schemas live backend-only; the frontend
  hand-mirrors the response shapes in `profileApi.ts`.
- Refresh tokens live in Redis only, no Postgres table.
- Email verification is 2-state (`REGISTERED` → `EMAIL_VERIFIED`), not the
  full Dept-Admin-reviewed state machine — there's no Admin module yet to do
  the reviewing.
- Rate limiting uses an in-memory store (single process this pass), not
  Redis-backed.
- No avatar upload — `avatarUrl` is a plain string field.
