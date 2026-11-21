# AlumniConnect — Beginner's Guide to the Project

This guide assumes you know a little JavaScript but have never worked on a project
this shape before. It explains what exists, how the pieces fit together, how to
run and change things, and what's coming next. Read it top to bottom once, then
use it as a reference.

---

## 1. What actually exists right now

Be precise about this, because it's easy to assume more is built than actually is.

| Piece | Status |
|---|---|
| SRS (requirements document) | ✅ Done — [AlumniConnect_SRS_v1.2.docx](../requirements/AlumniConnect_SRS_v1.2.docx) |
| Architecture plan (the *design*) | ✅ Done — [AlumniConnect_Architecture_v1.0.md](../architecture/AlumniConnect_Architecture_v1.0.md) |
| Frontend UI (`apps/web`) | ✅ Built and working — a real React app |
| Backend API (`apps/api`) | ✅ Built and working — **for Auth + Profile only** (see below) |
| Database (Postgres) | ✅ Real, local, running — see [DATABASE.md](DATABASE.md) |
| Git version control | ✅ Set up, with history from day one |

**The important nuance:** the backend covers exactly two of the SRS's 19
modules — **Auth** (register/login/verify/password reset) and **Profile**
(profile fields, career timeline, skills). Those are real: real database,
real password hashing, real tests. Everything else — the Feed, Network
(connections), and Admin screens — still runs on the same in-memory mock data
described below. You can tell which is which by watching what survives a
page refresh: profile edits do, a new feed post doesn't.

This was a deliberate choice, not an oversight — see
[AlumniConnect_Architecture_v1.0.md](../architecture/AlumniConnect_Architecture_v1.0.md) §18
for the phased plan, and §9 below ("What's next") for what a fresher would
build next, following the same pattern.

---

## 2. The documents you already have

1. **[AlumniConnect_SRS_v1.2.docx](../requirements/AlumniConnect_SRS_v1.2.docx)** — the Software
   Requirements Specification. Lists the 19 feature modules, who uses the
   system, and what "done" means. This is the *what*.

2. **[AlumniConnect_Architecture_v1.0.md](../architecture/AlumniConnect_Architecture_v1.0.md)** —
   the technical plan for the *whole* system: database design, API endpoints,
   security model, and a phased build order. This is the *how*. Skim its
   table of contents when you're not sure where a feature is supposed to live.

3. **This file** — the big picture and how to get running.

4. **[apps/api/README.md](../../apps/api/README.md)** — backend-specific quickstart
   (env vars, first run, folder structure, tests).

5. **[reference/API.md](../reference/API.md)** — every implemented endpoint, one table.

6. **[DATABASE.md](DATABASE.md)** — exact commands to set up,
   inspect, reset, and seed the local database.

---

## 3. Project folder tour

```
AlumniConnect/
├── README.md                             ← short overview, points into docs/
├── package.json                          ← root: npm workspaces tie apps/web + apps/api together
├── docs/                                 ← all documentation (index: docs/README.md)
│   ├── requirements/                     ← the SRS
│   ├── architecture/                     ← full technical plan
│   ├── guides/                           ← GUIDE.md (you are here), DATABASE.md
│   ├── reference/                        ← API.md endpoint reference
│   ├── planning/                         ← MVP_ROADMAP.md
│   ├── journeys/                         ← user journeys (.md + .pdf)
│   ├── reports/                          ← project reports
│   └── archive/                          ← original design-review handoff
├── .claude/
│   └── launch.json                       ← tells the preview tool how to start the dev server
└── apps/
    ├── web/                              ← the React frontend
    │   ├── package.json
    │   ├── vite.config.ts                ← dev server config (proxies /api to :4000)
    │   ├── tailwind.config.ts            ← design tokens: colors, fonts, breakpoints
    │   ├── .env                          ← VITE_API_BASE_URL (gitignored, copy from .env.example)
    │   └── src/
    │       ├── main.tsx                  ← entry point — mounts React, wraps QueryClientProvider
    │       ├── App.tsx                   ← all the routes (URLs) live here
    │       ├── types.ts                  ← shared TypeScript types for the still-mock screens
    │       ├── stores/
    │       │   ├── useAppStore.ts        ← Feed/Network/Admin mock state (see §5.1)
    │       │   └── useAuthStore.ts       ← real session: in-memory access token + user
    │       ├── lib/
    │       │   ├── apiClient.ts          ← typed fetch wrapper, auto-refresh on 401
    │       │   ├── queryClient.ts        ← TanStack Query setup
    │       │   ├── mockData.ts           ← starter data for the still-mock screens
    │       │   └── cn.ts                 ← tiny helper for combining CSS classes
    │       ├── components/ui/
    │       │   └── index.tsx             ← reusable pieces: Button, Card, Input, Avatar, TabBar...
    │       └── features/                 ← one folder per screen/area
    │           ├── auth/                 ← Login, Register, Verify — REAL, calls apps/api
    │           │   └── authApi.ts        ← the TanStack Query hooks for auth
    │           ├── profile/              ← Profile + subtabs — REAL, calls apps/api
    │           │   └── profileApi.ts     ← the TanStack Query hooks for profile/career/skills
    │           ├── shell/                ← app frame: TopBar, Sidebar, RightRail, SessionBoot
    │           ├── feed/                 ← MOCK — home feed and posts
    │           ├── network/              ← MOCK — Discover / Requests / Connections
    │           └── admin/                ← MOCK — admin dashboard
    │
    └── api/                              ← the Node.js/Express backend
        ├── package.json
        ├── .env                          ← DATABASE_URL, REDIS_URL, secrets (gitignored)
        ├── .env.test                     ← same, pointed at a separate test database
        ├── prisma/
        │   ├── schema.prisma             ← the database schema — source of truth for tables
        │   ├── migrations/                ← versioned history of schema changes
        │   └── seed.ts                    ← fills a fresh database with demo data
        ├── tests/                         ← Vitest + Supertest, run against a real test database
        └── src/
            ├── entrypoints/api.ts         ← starts the HTTP server
            ├── app.ts                     ← wires together all the middleware + routes
            ├── modules/
            │   ├── auth/                  ← register, login, verify, refresh, password reset
            │   └── users/                 ← profile, career entries, skills
            ├── platform/                  ← cross-cutting: JWT, password hashing, Prisma/Redis
            │   │                            clients, logging, error handling, config
            │   └── auth/refreshTokenStore.ts  ← the security-critical refresh-token rotation logic
            └── middleware/                ← requireAuth, validateBody, rate limiting
```

**Rule of thumb for finding things:** if it's a screen, it's under
`apps/web/src/features/`. If it's an API endpoint, it's under
`apps/api/src/modules/`. Database tables live in one file:
`apps/api/prisma/schema.prisma`.

---

## 4. Running the project

### First time only

```bash
# from the project root — installs BOTH apps/web and apps/api at once
npm install
```

npm workspaces means one `npm install` at the root handles both apps. You
only need to redo this when a `package.json` changes.

Then set up the database once — see **[DATABASE.md](DATABASE.md)**
for the exact commands (create the role/databases, run migrations, seed demo
data). You only do this once per machine.

### Every time you want to work on it

You need **two terminals** (or two dev-server tasks) running at once — the
backend and the frontend are separate processes:

```bash
# terminal 1 — backend, http://localhost:4000
cd apps/api
npm run dev

# terminal 2 — frontend, http://localhost:5173
cd apps/web
npm run dev
```

Open `http://localhost:5173` in a browser. Log in with the seeded demo
account (see [DATABASE.md](DATABASE.md) for the password), or
register a new account — the verification code prints to the **backend's**
terminal instead of sending a real email (see §7.3).

Any file you save under either app's `src/` reloads instantly — no restart
needed for either process.

### Other useful commands

```bash
# from the root, runs the command in both workspaces:
npm run typecheck    # TypeScript errors, both apps
npm run build        # production build, both apps
npm test              # backend test suite (Vitest + Supertest against a real test database)

# scoped to one app: add -w apps/api or -w apps/web
npm run dev -w apps/api
```

Run `typecheck` often while learning — it catches most mistakes before you
ever open a browser.

### Using it inside Claude Code

`.claude/launch.json` is set up for the frontend dev server, so you can ask
Claude to preview the app and it'll start `apps/web` automatically. The
backend needs to be started separately (Claude can run it via a background
Bash command) since the preview tool only manages one dev server target.

---

## 5. How the app actually works (the important part)

### 5.1 Two different kinds of state — know which is which

This is the single most important thing to understand about the current
codebase, because it looks like one app but is actually two systems stitched
together mid-migration:

| | Auth + Profile | Feed / Network / Admin |
|---|---|---|
| Where the data lives | Real Postgres database | In-memory only (`useAppStore.ts`) |
| Survives a page refresh? | Yes | No |
| How a component reads it | `useProfileQuery()` (TanStack Query, in `profileApi.ts`) | `useAppStore((s) => s.posts)` (Zustand) |
| How a component changes it | `useUpdateProfileMutation()` etc. — sends an HTTP request | `useAppStore((s) => s.addPost)` — direct in-memory update |

If you're debugging "why doesn't my change show up," the first question is
always: **is this a real screen or a mock screen?** Real screens (Login,
Register, Verify, Profile) talk to `apps/api` over HTTP. Mock screens (Feed,
Network, Admin) never leave the browser tab.

### 5.2 The real side: TanStack Query + a typed API client

`src/lib/apiClient.ts` is a thin wrapper around `fetch` that every real
screen goes through:

```tsx
export function useProfileQuery() {
  return useQuery({
    queryKey: ['me'],
    queryFn: () => apiRequest<{ data: ApiMe }>('/me').then((r) => r.data),
  });
}
```

It automatically attaches the logged-in user's access token, and — this is
the part worth understanding — if a request comes back `401 Unauthorized`
(the access token expired, which happens every 15 minutes by design), it
silently calls `/auth/refresh` once and retries the original request. You
never see this happen; the screen just... keeps working. `useAuthStore.ts`
holds the access token in memory only (not localStorage) — a full page
reload loses it, and `SessionBoot.tsx` transparently re-establishes the
session on boot using a cookie the browser holds automatically. See
`apps/web/src/features/shell/SessionBoot.tsx`'s comment block for a real bug
that was found and fixed here (React re-running startup code twice in
development mode caused a false "stolen token" detection) — it's a good
example of how subtle this stuff can get.

### 5.3 The mock side: one Zustand store

`src/stores/useAppStore.ts` still holds everything for Feed/Network/Admin —
the same pattern as before the backend existed:

```tsx
const posts = useAppStore((s) => s.posts);
const addPost = useAppStore((s) => s.addPost);
```

No props drilling, no context providers. Call an action, every component
reading that state re-renders. `src/lib/mockData.ts` holds the starter data
these screens seed from.

### 5.4 Screens and routing

`src/App.tsx` is the map of every URL:

```
/login                → LoginScreen        (real)
/register              → RegisterScreen     (real)
/verify                → VerifyScreen       (real)
/app/feed               → FeedScreen         (mock)
/app/profile             → ProfileScreen      (real)
/app/network              → NetworkScreen      (mock)
/app/admin                 → AdminScreen        (mock, admin role only)
```

The `/app/*` routes nest inside `AppShell` (top bar, sidebar, right rail),
via React Router's `<Outlet />`.

### 5.5 The backend: layered, one module per feature

`apps/api/src` follows a consistent pattern for both Auth and Profile:

```
modules/auth/
├── auth.routes.ts        ← "which URL maps to which function"
├── auth.controller.ts    ← reads the HTTP request, calls the service, shapes the response
├── auth.service.ts       ← the actual business logic and rules
├── auth.repository.ts    ← the only place that talks to Prisma/the database
└── auth.schema.ts        ← Zod validation rules for each request body
```

If you want to know "what happens when someone logs in," start at
`auth.routes.ts` to find the handler, then follow it into
`auth.controller.ts` → `auth.service.ts`. The repository is the bottom layer
— it's the only file allowed to import the Prisma client directly.

### 5.6 Styling

Every visual style is a **Tailwind CSS** class name directly in the JSX. The
actual color/font/spacing values are defined once in
`apps/web/tailwind.config.ts` — the single source of truth for the visual
design.

---

## 6. Common things you'll want to do

### Add a new field to the profile (real, persisted)

This one now touches three layers, since it's real data:

1. Add the column to `apps/api/prisma/schema.prisma`'s `AlumniProfile` model.
2. Run `npx prisma migrate dev --name add_my_field` inside `apps/api` — this
   generates and applies a migration file.
3. Add the field to `updateProfileSchema` in
   `apps/api/src/modules/users/users.schema.ts` if it should be editable.
4. Add it to the `ApiProfile` interface in `apps/web/src/features/profile/profileApi.ts`.
5. Display/edit it in whichever component makes sense (`AboutPanel.tsx`,
   `ProfileHeader.tsx`).

### Add a new mock action (e.g. "delete a post" on the Feed)

Same as before the backend existed — this is still pure client state:

1. Open `apps/web/src/stores/useAppStore.ts`.
2. Add the function to the `AppState` interface.
3. Implement it inside `create<AppState>((set) => ({ ... }))`.
4. Call it from a component with `useAppStore((s) => s.yourAction)`.

### Add a new backend endpoint

1. Add a Zod schema for the request body/params in the module's `*.schema.ts`.
2. Add the business logic to `*.service.ts` — this is where an ownership
   check goes if the endpoint takes an `:id` (see `career.service.ts`'s
   `assertOwnedEntry` for the pattern — **every** endpoint that takes an
   `:id` belonging to a user must check that the calling user actually owns
   that row, or any logged-in user can edit anyone else's data).
3. Add the controller function to `*.controller.ts`.
4. Wire the route in `*.routes.ts`, with `requireAuth` if it needs a logged-in
   user.
5. Add a test in `apps/api/tests/` — see §7 below.

### Add a brand-new screen

1. Create a folder under `apps/web/src/features/your-feature/`.
2. Build the component — decide up front: is this real (needs a backend
   endpoint) or mock (client-only for now)?
3. Add a `<Route path="..." element={<YourScreen />} />` in `App.tsx`.
4. If it should appear in navigation, add it to `Sidebar.tsx`.

### Change a color or font

Edit `apps/web/tailwind.config.ts`. Every screen using that token updates at
once.

---

## 7. The backend and database, in detail

### 7.1 What's real

Auth (register, login, email verification, password reset/change) and
Profile (personal/academic/professional fields, career timeline, skills) —
backed by a real local **PostgreSQL** database via **Prisma**, with **Redis**
handling refresh-token storage and rate limiting. Full endpoint list:
[reference/API.md](../reference/API.md). Full setup/reset/seed instructions:
[DATABASE.md](DATABASE.md).

### 7.2 Why Postgres, and why nothing else

Postgres alone handles both structured data (profiles, connections) *and*
full-text search (the alumni search feature, not yet built), which normally
would tempt a project into adding a second system like Elasticsearch. For a
project this size, that second system would be pure operational overhead —
so it was deliberately left out. See architecture doc §3.2 for the reasoning
in full.

### 7.3 Why there's no real email

Registration and password reset generate a real code/token, but instead of
emailing it, the backend logs it to its own terminal:

```
[dev-mailer] Verification code for you@diu.edu.bd: 482910
```

This is intentional — wiring up a real email provider (Resend, SendGrid)
needs an account and API key nobody has set up yet, and it's not needed to
develop or demo the feature. See `apps/api/src/platform/mailer/consoleMailer.ts`
— when a real provider is added later, only that one file changes.

### 7.4 A deliberately simplified verification workflow

The architecture doc's full design (§8.2) has alumni accounts reviewed by a
Department Admin before being fully trusted. That doesn't exist yet — there's
no Admin backend — so this build uses a simpler two-step version: register,
then verify your email, and you're in. When the Admin module gets built,
this is one of the things that gets extended, not replaced.

### 7.5 What's NOT real yet

Feed posts, connections, and admin actions (verification queue, moderation
queue) all still live only in the browser tab (`useAppStore.ts` /
`mockData.ts`), exactly as described in §5.1/§5.3. Nothing you do there is
saved.

---

## 8. Version control

Git is already set up, with history starting from the original frontend-only
prototype through the backend build. From here on, commit whenever you
finish a small, working piece of work, and describe *why* the change was
made, not just what changed — future-you (or a fresher reading the log) will
thank you.

```bash
git log --oneline    # see the history so far
git status            # what's changed since the last commit
```

If you want to push to a remote (GitHub), check whether one is already
configured:

```bash
git remote -v
```

---

## 9. What's next (in order)

Following the same pattern that built Auth + Profile — one real vertical
slice at a time, always with tests, always verified against the real
database before moving on:

1. **Network (Module 7 — connections)** — probably the next-easiest, since
   it's conceptually similar to what already exists: a `connections` table,
   endpoints to request/accept/decline, ownership checks on every mutation.
2. **Communities + Feed (Modules 5/6/8)** — bigger: posts, comments,
   reactions, polls. Architecture doc §5.3 explains why department and batch
   communities should share one table rather than two.
3. **Admin (verification queue, moderation queue)** — once this exists, the
   simplified 2-state verification workflow (§7.4) can be extended to the
   real Dept-Admin-reviewed state machine from architecture §8.2.
4. **Real-time** (chat, live notifications) — deliberately deferred the
   whole way through; architecture doc §7 has the Socket.IO design when
   you're ready for it.

For each one: design the Prisma schema addition, build the module following
the routes → controller → service → repository pattern in `modules/users/`,
write tests before considering it done, then rewire the corresponding
frontend screen off `useAppStore.ts` mock data and onto real TanStack Query
hooks — exactly the sequence this guide's own history followed.

---

## 10. Troubleshooting

**`npm run dev` fails with "command not found: node"**
Node isn't installed or isn't on your PATH. Reinstall with
`brew install node` (macOS) and open a new terminal.

**The frontend loads but nothing works / network errors in the console**
The backend probably isn't running. You need `apps/api`'s `npm run dev`
running in a separate terminal — see §4.

**`GET /health` (or any API call) fails with a database/Redis error**
Postgres or Redis isn't running locally. Check with
`brew services list` — both should show `started`. See
[DATABASE.md](DATABASE.md).

**Changes to a file don't show up in the browser**
Check the terminal running `npm run dev` for a red error — if the file has a
syntax error, Vite will refuse to reload and show the error both in the
terminal and as an overlay in the browser itself.

**TypeScript complains about a type it can't find**
Usually means a package needs installing, or `@types/<package>` is missing.
Run `npm run typecheck` for the exact error and file/line.

**"Cannot find module '@/...'"**
The `@` shortcut points to `src/`. Check that the file exists at that path,
and that the spelling matches exactly (case-sensitive).

**The page shows a blank white screen**
Open the browser's developer console (F12 or right-click → Inspect →
Console tab) — React will print the actual error there.

**A registered/verified user can't log in ("verify your email")**
The verification code is printed in the **backend's** terminal, not emailed
— see §7.3. Search that terminal's output for `[dev-mailer]`.

**Backend tests fail with a database connection error**
The test database (`alumniconnect_test`) probably doesn't exist yet, or
`.env.test` is missing/wrong. See [DATABASE.md](DATABASE.md).
