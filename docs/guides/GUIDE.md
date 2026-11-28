# AlumniConnect — Beginner's Guide to the Project

This guide assumes you know a little JavaScript but have never worked on a project
this shape before. It explains what exists, how the pieces fit together, how to
run and change things, and what's still to do. Read it top to bottom once, then
use it as a reference.

---

## 1. What actually exists right now

| Piece | Status |
|---|---|
| SRS (requirements document) | ✅ Done — [AlumniConnect_SRS_v1.2.docx](../requirements/AlumniConnect_SRS_v1.2.docx) |
| Architecture plan (the *design*) | ✅ Done — [AlumniConnect_Architecture_v1.0.md](../architecture/AlumniConnect_Architecture_v1.0.md) |
| Frontend (`apps/web`) | ✅ A real React app — **every screen talks to the backend** |
| Backend API (`apps/api`) | ✅ Node + Express + Prisma covering all 14 must-have SRS modules, 100+ automated tests |
| Database (PostgreSQL) + Redis | ✅ Real, local, running — see [DATABASE.md](DATABASE.md) |
| Git version control | ✅ Full history, pushed to GitHub (`main`) |

**There is no mock data left.** Everything you see in the app is stored in the
database and survives a page refresh. What the product does today:

- **Accounts:** register → verify email → wait for an admin to approve → use the app. Forgot/reset password, show/hide password fields.
- **Email:** real emails over Gmail SMTP — verification, reset, admin invitations, approval decisions, "people waiting" alerts for admins, and opt-out social emails (connection requests, referrals, unread messages) — see §7.3.
- **For members:** profile (about, career timeline, skills) and everyone else's profiles, network (discover, requests, connections), search, department and batch community feed (posts, polls, links, likes, comments), jobs and referral requests, events with RSVP, one-to-one messaging, notifications.
- **For admins** (admin-only accounts: no member features): **department admins** do all user work for their own department (approval queue, user list and profiles, suspend/reactivate, and a read-only **Content** view of everything their students post: posts, comments, jobs, events, connections); the **super admin** sets up departments and their admins and sees counts and an activity log, but never approves or opens users.

How each kind of user moves through the app is in
**[../journeys/USER_JOURNEYS.md](../journeys/USER_JOURNEYS.md)** (also as a PDF). The honest list of
what is **not** built yet is in §7.5 and §9.

---

## 2. The documents you already have

1. **[AlumniConnect_SRS_v1.2.docx](../requirements/AlumniConnect_SRS_v1.2.docx)** — the Software
   Requirements Specification. Lists the 19 feature modules, who uses the
   system, and what "done" means. This is the *what*.
2. **[AlumniConnect_Architecture_v1.0.md](../architecture/AlumniConnect_Architecture_v1.0.md)** —
   the technical plan for the *whole* system: database design, API endpoints,
   security model, and a phased build order. This is the *how*. Some of it was
   deliberately simplified during the build — [MVP_ROADMAP.md](../planning/MVP_ROADMAP.md) lists each deviation and why.
3. **This file** — the big picture and how to get running.
4. **[apps/api/README.md](../../apps/api/README.md)** — backend quickstart (env vars, first run, tests).
5. **[reference/API.md](../reference/API.md)** — every implemented endpoint, one table per module.
6. **[DATABASE.md](DATABASE.md)** — exact commands to set up, inspect, reset, and seed the local database.
7. **[planning/MVP_ROADMAP.md](../planning/MVP_ROADMAP.md)** — progress against the SRS success criteria, stage by stage.
8. **[journeys/USER_JOURNEYS.md](../journeys/USER_JOURNEYS.md)** — what each role does, step by step.

The full index lives in [../README.md](../README.md).

---

## 3. Project folder tour

```
AlumniConnect/
├── README.md                             ← short overview, points into docs/
├── package.json                          ← root: npm workspaces tie apps/web + apps/api together
├── docs/                                 ← all documentation (index: docs/README.md)
│   ├── requirements/ architecture/ guides/ reference/ planning/ journeys/ reports/ archive/
├── .claude/launch.json                   ← tells the preview tool how to start the web dev server
└── apps/
    ├── web/                              ← the React frontend
    │   ├── vite.config.ts                ← dev server (port 5173)
    │   ├── tailwind.config.ts            ← design tokens: colors, fonts, breakpoints
    │   ├── .env                          ← VITE_API_BASE_URL (gitignored, copy from .env.example)
    │   └── src/
    │       ├── main.tsx                  ← entry point — mounts React, wraps QueryClientProvider
    │       ├── App.tsx                   ← all the routes (URLs) live here
    │       ├── stores/useAuthStore.ts    ← the logged-in user + in-memory access token
    │       ├── lib/
    │       │   ├── apiClient.ts          ← typed fetch wrapper, auto-refresh on 401
    │       │   ├── queryClient.ts        ← TanStack Query setup
    │       │   ├── publicApi.ts          ← university name, departments, counts (login/register pages)
    │       │   ├── avatar.ts             ← generated initials avatars (never photos of real people)
    │       │   └── cn.ts, timeAgo.ts     ← small helpers
    │       ├── components/
    │       │   ├── ui/index.tsx          ← Button, Card, Input, PasswordInput, Select, Avatar, TabBar...
    │       │   └── PersonLink.tsx        ← turns a name/avatar into a link to that person's profile
    │       └── features/                 ← one folder per area; each has a *Api.ts with its query hooks
    │           ├── auth/                 ← Login, Register, Verify, Forgot/Reset password
    │           ├── shell/                ← app frame: TopBar, Sidebar, RightRail, SessionBoot,
    │           │                            plus the two "gate" screens (pending approval, forced password change)
    │           ├── feed/                 ← community feed and posts
    │           ├── profile/              ← your profile (editable) and other people's (read-only)
    │           ├── network/              ← Discover / Requests / Connections
    │           ├── search/               ← alumni search
    │           ├── jobs/  events/  messaging/  notifications/
    │           └── admin/                ← dashboard: Overview, Users, Departments, Activity, Administrators
    │
    └── api/                              ← the Node.js/Express backend
        ├── .env / .env.test              ← DATABASE_URL, REDIS_URL, secrets (gitignored)
        ├── prisma/
        │   ├── schema.prisma             ← the database schema — source of truth for tables
        │   ├── migrations/               ← versioned history of schema changes
        │   └── seed.ts                   ← fills a fresh database with demo data
        ├── scripts/create-super-admin.ts ← one-time command to create the first super admin
        ├── tests/                        ← Vitest + Supertest, run against a real test database
        └── src/
            ├── entrypoints/api.ts        ← starts the HTTP server
            ├── app.ts                    ← wires together all the middleware + routes
            ├── modules/                  ← one folder per feature (see §5.5)
            │   auth  users  network  feed  jobs  events  notifications
            │   messaging  search  public  admin
            ├── platform/                 ← cross-cutting: JWT, password hashing, Prisma/Redis clients,
            │                               logging, errors, config, avatar generator, session shape
            └── middleware/               ← requireAuth, requireRole, approvalGate, validateBody, rate limits
```

**Rule of thumb for finding things:** a screen is under `apps/web/src/features/`.
An API endpoint is under `apps/api/src/modules/`. Database tables live in one
file: `apps/api/prisma/schema.prisma`.

---

## 4. Running the project

### First time only

```bash
# from the project root — installs BOTH apps at once
npm install
```

Then set up the database once — see **[DATABASE.md](DATABASE.md)** for the exact
commands (create the role/databases, run migrations, seed demo data).

### Every time you want to work on it

You need **two terminals** — the backend and the frontend are separate processes:

```bash
# terminal 1 — backend, http://localhost:4000
npm run dev:api

# terminal 2 — frontend, http://localhost:5173
npm run dev:web
```

Open `http://localhost:5173`. Files you save under either app's `src/` reload
automatically.

**After a `git pull`** you don't need to do anything for the database: `npm run dev:api` first applies any
new migrations to your dev database, and `npm test` does the same for the test database. To do it by hand
(for example before opening Prisma Studio), run `npm run db:update` from the project root. How this works,
and how to write a migration yourself, is in [DATABASE.md §5](DATABASE.md#5-keeping-every-database-up-to-date).

### Demo accounts (created by the seed)

All use the password **`Password123!`** — development only.

| Role | Email | What you see |
|---|---|---|
| Super admin | `admin@diu.edu.bd` | Overview (counts + Administrators), Departments, Activity. **No** user list or approvals |
| Department admin (Computer Science) | `cs.admin@diu.edu.bd` | Overview, Approvals, People, Batches, Reports and Content, for Computer Science only |
| Student / alumnus, **batch moderator** | `amara.okafor@diu.edu.bd` | The full member app, plus Moderation for the Computer Science 50th batch |
| Student, **pending approval** | `tariq.nasser@diu.edu.bd`, `zainab.ahmed@diu.edu.bd` | The "Awaiting approval" screen — approve them as the CS admin to watch it unlock |

About 20 other approved alumni exist too (e.g. `leo.fernandez@diu.edu.bd`), which makes
Discover, Search and messaging worth trying. Use two browsers (or a private
window) to be two people at once, because logging in as someone else replaces the
session in that browser.

### Creating admins

- **First super admin** (only needed on a fresh database without the seed). There is deliberately no screen for this:
  ```bash
  cd apps/api
  npm run admin:create-super -- --email you@your-university.edu --name "Your Name"
  ```
  Set `SUPER_ADMIN_PASSWORD=...` to choose the password, or leave it out and one is generated and printed once.
- **Department admins** are a pool. A super admin **invites** an admin under Administrators (name and email; the department is optional, "Not assigned yet"). Each new admin is **emailed an invitation link** (valid 7 days) and chooses their own password there — no password is ever shown or handed over. Departments then **pick** from that pool with a drop-down — no email to retype: "Add a department" asks for a name and an existing admin, and "+ Admin" on a department assigns another one. Picking an admin who already manages another department moves them, unless they're its only active admin (they show as unavailable in the list). A department must always keep one active admin. An admin with no department sees a "not assigned yet" screen until one is assigned; they're emailed when it happens.
- **Batch moderators** are chosen by a department admin under Batches → "+ Moderator", from a drop-down of the department's approved members (the batch's own members first). They stay ordinary members with a Moderation page; see §5.3.
- The seed gives every demo user a batch (one per department and graduation year, numbered year − 1970: 2020 → the 50th batch). That numbering is only demo data; real batches are created by department admins.
- The seeded departments Business, Design and Mechanical Eng. have **no admin yet**, so the Departments tab flags them "Admin required" until you assign one.

### Other useful commands

```bash
npm run typecheck    # TypeScript errors, both apps
npm run build        # production build, both apps
npm test              # backend test suite against a real test database

npm run dev -w apps/api     # scope any script to one app
```

Run `typecheck` often while learning — it catches most mistakes before you open a browser.

### Using it inside Claude Code

`.claude/launch.json` is set up for the frontend dev server, so you can ask
Claude to preview the app and it will start `apps/web` automatically. The
backend needs to be started separately (Claude can run it as a background
command) since the preview tool manages one dev server.

---

## 5. How the app actually works (the important part)

### 5.1 One kind of state: the server's

All real data lives in PostgreSQL and is read and changed through the API.
The frontend keeps almost nothing of its own:

| Kind of data | Where it lives | How a component uses it |
|---|---|---|
| Anything from the server (profiles, posts, jobs, users...) | Database, cached by **TanStack Query** | A hook such as `useJobsQuery()` to read, `useCreateJobMutation()` to change; each feature's `*Api.ts` holds them |
| Who is logged in | `stores/useAuthStore.ts` (Zustand), in memory only | `useAuthStore((s) => s.user)` |
| Small UI bits (is this form open?) | Local `useState` in the component | — |

Debugging "why doesn't my change show up?" is almost always one of: the
request failed (check the Network tab), or the query wasn't **invalidated**
after a mutation, so the screen still shows cached data. Look at how an
existing `*Api.ts` calls `queryClient.invalidateQueries(...)` in `onSuccess`.

### 5.2 The API client and sessions

`src/lib/apiClient.ts` is a thin wrapper around `fetch` that every request goes through:

```tsx
export function useJobsQuery() {
  return useInfiniteQuery({
    queryKey: ['jobs'],
    queryFn: ({ pageParam }) => apiRequest<{ data: ApiJobPost[]; pageInfo: PageInfo }>(`/jobs?limit=20${...}`),
    ...
  });
}
```

It attaches the access token automatically. If a request returns `401`
(the 15-minute token expired), it silently calls `/auth/refresh` once and
retries. `useAuthStore` holds the token in memory only (not localStorage);
after a page reload `SessionBoot.tsx` restores the session from the
httpOnly refresh cookie. If an admin suspends you, the next request returns
`403 ACCOUNT_SUSPENDED`; the client then drops the session and you land on the login page.

### 5.3 Roles, approval, and the gates

Three kinds of user (`Role` in `schema.prisma`; there is no separate student
role — a student registers like anyone else and is stored as `ALUMNI`):

| Role | Gets an account by | Sees |
|---|---|---|
| `ALUMNI` (student/alumnus) | Registering, verifying email, then **being approved by a batch moderator or an admin** | The member app |
| `ALUMNI` + **batch moderator** | A department admin picking an approved member for one or more batches (`BatchModerator` table) | The member app, plus a Moderation page for their batches |
| `DEPT_ADMIN` | A super admin creating them, assigned to **one department** (a department may have several admins) | Admin dashboard for their department: approvals, people, batches and moderators, reports, content |
| `SUPER_ADMIN` | The `admin:create-super` command | Admin dashboard for structure: departments, admins, counts, activity. **Never** individual users |

**Admin accounts are admin-only.** They get the dashboard and Account settings (change password), not the member app: the server returns `403 ADMIN_ONLY` for posting, messaging, search and the other member endpoints. A **department admin** can instead *read* what their own department's students post and do through `/admin/content/*` and `/admin/users/:id/activity` (see API.md); private messages are never exposed, and the super admin has no access to user content. Members can change their password from Account settings too.

Three gates decide what a logged-in user sees (in `features/shell/AppShell.tsx`, in this order):

1. **Not logged in** → redirected to `/login`.
2. **Account flagged "must change password"** → forced "choose your own password" screen. Invited admins no longer hit this (they set their password from the emailed link); it remains as a safety net.
3. **Not yet approved** → "Awaiting approval" screen (it checks every 10 s and opens the app by itself).

The same rules are enforced **on the server**, not just hidden in the UI:
`middleware/approvalGate.ts` answers `403 PENDING_APPROVAL` for everything except
`/me` until an admin approves the account, and answers `403 ACCOUNT_SUSPENDED`
the moment an account is suspended — even if the user still holds a valid token.

**Department scope** is the rule you must never break: a department admin
may only act on people in their own department. It is checked in the service
layer from the database (`modules/admin/adminScope.ts`), never trusted from
the login token, and acting outside it returns 403. Tests cover it.

**Batches and batch scope.** Each department has numbered batches ("51st batch", a `Batch` row with the
department name and number); each member is in at most one (`AlumniProfile.batchId`) and gets that batch's
private feed. A **batch moderator** keeps role `ALUMNI`; their powers come from `BatchModerator` rows and are
checked the same way as department scope, fresh from the database on every request
(`modules/batches/moderatorScope.ts`): only for batches of their own department, never archived ones, and only
while they're approved and not suspended. A moderator can approve classmates of their batch, flag doubtful
applicants to the admin, handle reports in the batch feed, remove posts and comments there, and pin one
announcement. They can't reject or suspend anyone. Everything they do goes to the audit log with the department
(`AdminAuditLog.department`), which the department admin reads in Batches; the super admin's activity feed
leaves moderators out. `tests/batch.moderators.test.ts` covers the isolation rules.

#### Who can do what (summary of the current build)

There are three account types; a **batch moderator** is a student/alumnus with extra rights over their own
batch, not a separate account. Demo logins (password `Password123!`): `amara.okafor@diu.edu.bd` (student and
moderator of the CS 50th batch), `cs.admin@diu.edu.bd` (department admin, Computer Science),
`admin@diu.edu.bd` (super admin).

**1. Student / alumnus (`ALUMNI`)**

Getting in: registers (name, optional student ID, email, department, graduation year, optional batch), verifies
the email with a 6-digit code, then waits for a batch moderator or the department admin to approve them. While
waiting they only see the "Awaiting approval" screen, where they can choose their batch. They can reset a
forgotten password by email, change it in Account settings, and choose which optional emails they get.

| Area | What they can do |
|---|---|
| Profile | Edit details, career timeline and skills; open other members' profiles. Can't change their department; can set their batch only once, if they have none |
| Feed | Two feeds: their department and their own batch. Post, poll (2–6 options), share links, like, comment, vote, **report** a post |
| Network | Discover alumni, send / accept / reject connection requests; search by name, company, title, city or skill, filtered by department, batch and year |
| Messages | Chat with accepted connections only |
| Jobs | Post jobs, request a referral (once per job), see referral requests on their own jobs |
| Events | Create events, RSVP Going / Interested / Can't go, see attendees |
| Notifications | Bell alerts (requests, accepts, referrals, comments, messages) plus emails |

They can't edit or delete their own posts or comments, see other batches' feeds, see pending or suspended
members, or use anything in the admin dashboard.

**2. Batch moderator (a student with moderator rights)**

Everything a student can do, plus, **only for the batches they moderate**:

| Can | Can't |
|---|---|
| See classmates who signed up for their batch and **approve** them | **Decline** or **suspend** anyone (the department admin's job) |
| **Flag** a doubtful sign-up to the department admin with a note | Touch the department feed or any other batch, even the same number in another department |
| Handle **reports** from their batch feed: remove the post or keep it | See other batches' sign-ups, reports or members |
| **Remove** any post or comment in the batch feed | Use the admin dashboard or read private messages |
| **Pin** one announcement to the top of the batch feed (a new pin replaces the old) | |
| See their batch's member list | |

They get a **Moderation** page and a "Moderator" badge (profile and batch feed). They're emailed when given or
losing the role, and notified when someone signs up for their batch. Their rights end straight away if they're
removed, moved to another batch, suspended, or the batch is archived. Everything they do is logged and their
department admin can read it.

**3. Department admin (`DEPT_ADMIN`)**

An admin-only account for **one department**: they can't post, comment, message or search as a member.

| Tab | What they can do |
|---|---|
| Overview | Department counts, and how many people are waiting for approval |
| Approvals | **Approve or decline** applicants (declining suspends the account); see moderators' flag notes. Emailed about new applicants (first one at once, then at most hourly, plus a daily reminder) |
| People | Search and filter by status or batch (including "Not in a batch"); full details with contact info and activity; place or move a member in a batch; **suspend** with a reason or reactivate |
| Batches | Create batches by number, renumber, archive, delete if empty; **add or remove moderators** (several per batch); moderator activity log |
| Reports | Every report from the department feed and all its batch feeds: remove the post or keep it |
| Content | Read-only view of what their students post (posts, comments, polls, jobs, events) and each student's activity. Never private messages |

They can't see or act on other departments, create admins or departments, or use the member app. An admin with
no department yet sees a "not assigned yet" screen.

**4. Super admin (`SUPER_ADMIN`)**

Runs the **university's structure**. Created only from the command line (`npm run admin:create-super`), never
in the app.

| Tab | What they can do |
|---|---|
| Overview | University-wide counts |
| Departments | **Create** a department by picking its first admin from a drop-down, add more admins (+ Admin), **rename** (everyone and their batches move with it), **delete** once it has no members. Departments with no active admin are flagged "Admin required" |
| Administrators | **Invite** department admins (emailed set-password link; department optional), assign or move them, **suspend** or reactivate them, send a new password link. A department's last active admin can't be suspended or moved |
| Activity | Latest admin actions. For member-related actions it shows only what was done and by whom, never the member's name or reason. Moderators' actions aren't shown |

They can't approve or see users, open member profiles, read posts or content, manage batches or moderators, or
use the member app.

**Who handles what:**

```
Super admin      → departments and department admins
Department admin → one department: people, approvals, batches, moderators, reports
Batch moderator  → their batch: approve classmates, keep the batch feed clean
Student          → uses the network
```

### 5.4 Screens and routing

`src/App.tsx` is the map of every URL:

```
/login  /register  /verify  /forgot-password  /reset-password      public screens
/app/feed                       community feed (batch + department tabs)
/app/profile                    your profile (editable)
/app/profile/:userId            someone else's profile (read-only)
/app/network                    Discover / Requests / My network
/app/search                     alumni search (also reached from the top-bar box)
/app/jobs   /app/events   /app/messages
/app/admin                      dashboard — admins only
```

The `/app/*` routes nest inside `AppShell` (top bar with the notification bell,
sidebar, right rail) via React Router's `<Outlet />`. Any name or avatar in
the app is a `PersonLink` to `/app/profile/:userId`.

### 5.5 The backend: layered, one module per feature

`apps/api/src/modules` has one folder per feature, each built the same way:

```
modules/jobs/
├── jobs.routes.ts        ← "which URL maps to which function"
├── jobs.controller.ts    ← reads the HTTP request, calls the service, shapes the response
├── jobs.service.ts       ← the actual business logic and rules (ownership checks live here)
├── jobs.repository.ts    ← the only place that talks to Prisma/the database
└── jobs.schema.ts        ← Zod validation rules for each request body
```

To learn "what happens when X", start at `*.routes.ts` and follow it down.
Modules: `auth`, `users` (profile, career, skills), `network` (connections),
`feed` (communities, posts), `jobs`, `events`, `notifications`, `messaging`,
`search`, `public` (login-page data), `admin` (approval, user/department/admin
management, audit log). A few simpler ones (`search`, `public`) are a single `*.routes.ts`.

One dependency rule keeps things from tangling: modules may call *into*
`notifications` (to notify someone) and `admin` may use `feed`, but never the
reverse — otherwise you get circular imports. That is why *filing* a report
lives in `feed` while *reviewing* them lives in `admin`.

### 5.6 Styling

The look is **white, glass and soft blue**. The approved design reference is
[docs/design/redesign-glass.html](../design/redesign-glass.html); open it in a browser
(the `design-mockups` entry in `.claude/launch.json` serves it on port 4600).

Every visual style is a **Tailwind CSS** class name directly in the JSX. Colors,
fonts, shadows and breakpoints are defined once in `apps/web/tailwind.config.ts`.
The glass surfaces and gradient buttons are small classes in `apps/web/src/index.css`:

| Class | Use |
|---|---|
| `glass` / `glass-strong` | Frosted panels with real blur: top bar, phone tab bar, menus, dialogs. Use sparingly; blur costs performance |
| `glass-card` | Translucent white card without blur, for anything in a long list (what `Card` uses) |
| `btn-primary` / `btn-success` | Flat solid fills (no gradient or glow) for the one primary action on a screen, darker on hover and press |
| `sky-tile` | Pale blue tile behind icons and dates |
| `stagger` | On a list container: children fade up one after another |
| `lift` (or `<Card interactive>`) | Gentle hover lift for clickable cards |
| `skeleton` (or `<SkeletonList>`) | Shimmering placeholder while data loads; use instead of "Loading…" text |

**Motion** is defined in `tailwind.config.ts` (`animate-fade-up`, `animate-scale-in` for menus,
`animate-fade-down` for panels that open, `animate-pop` for small confirmations, `animate-float`
for the sign-in illustration…). Keep it short (under ~0.4 s) and ease-out. Every animation is
switched off automatically for people who turn on "reduce motion" on their device (`index.css`).
Pages fade up on navigation because `<main>` in `AppShell` is keyed by the path; to replay an
entrance inside one page (tabs), key the container by the tab.

**Numbers** that people watch (dashboard stats, likes, comments, votes, connections, badges)
use `<AnimatedNumber value={n} />` from `components/AnimatedNumber.tsx`: an odometer where each
digit rolls into place — from zero when it first appears, and only the changed digits when the
value updates. `<CountLabel value={n} one="comment" many="comments" />` adds the right word.

Reusable pieces (`Button`, `Card`, `Chip`, `Input`, `PasswordInput`, `Avatar`, `TabBar`,
`EmptyState`, `PageHeader`...) are in `components/ui/index.tsx`. Icons come from
`@tabler/icons-react` (line icons, `stroke={1.8}`); don't use emoji in the UI. The sign-in illustration is an inline SVG in `features/auth/AuthIllustration.tsx` — no photos.

Navigation lives in `features/shell/navItems.ts`: the desktop sidebar (`Sidebar.tsx`)
and the phone tab bar (`MobileTabBar.tsx`) both read it. Admin sections are tabs of
`/app/admin` addressed with `?tab=` (for example `/app/admin?tab=approvals`).

---

## 6. Common things you'll want to do

### Add a new field to the profile

1. Add the column to `apps/api/prisma/schema.prisma`'s `AlumniProfile` model.
2. Create the migration inside `apps/api`: `npx prisma migrate dev --name add_my_field` generates the SQL into `prisma/migrations/` and applies it to your dev database. **Commit that folder** with your code: it is what updates everyone else's database after they pull ([DATABASE.md §5](DATABASE.md#5-keeping-every-database-up-to-date)).
3. The test database catches up by itself the next time you run `npm test`.
4. Add the field to `updateProfileSchema` in `apps/api/src/modules/users/users.schema.ts` if it should be editable. (`department` deliberately isn't — it decides who reviews you.)
5. Add it to `ApiProfile` / `ApiPublicProfile` in `apps/web/src/features/profile/profileApi.ts`.
6. Show or edit it in `AboutPanel.tsx` / `ProfileHeader.tsx`.

### Add a new backend endpoint

1. Add a Zod schema for the body/params in the module's `*.schema.ts`.
2. Add the logic to `*.service.ts`. If the endpoint takes an `:id` that belongs to a user, **check the caller owns it** (see `career.service.ts`'s `assertOwnedEntry`) — otherwise any logged-in user can edit anyone's data. If it's an admin action, call `getAdminScope` and `assertDepartmentInScope` so a department admin can't reach outside their department.
3. Add the controller function, then wire the route in `*.routes.ts` with `requireAuth` (and `requireRole('SUPER_ADMIN')` for super-admin-only routes).
4. Document it in [reference/API.md](../reference/API.md).
5. Add a test in `apps/api/tests/` — see §7.

### Add a new screen backed by real data

1. Build the endpoint first (above).
2. Create `apps/web/src/features/your-feature/` with a `yourFeatureApi.ts` (query + mutation hooks, invalidating the right query keys on success) and the screen component.
3. Add a `<Route>` in `App.tsx` and, if it belongs in navigation, an entry in `Sidebar.tsx`.
4. Wrap any person's name/avatar in `<PersonLink userId=...>` so it opens their profile.

### Add a database table

Edit `schema.prisma`, run `npx prisma migrate dev --name what_it_is`, commit the new `prisma/migrations/` folder, and add the table to `truncateAll()` in `apps/api/tests/helpers.ts` **if it has no foreign key to `User`** (otherwise rows leak between tests).

### Change a color or font

Edit `apps/web/tailwind.config.ts`. Every screen using that token updates at once.

---

## 7. The backend and database, in detail

### 7.1 What's real

Everything in §1. It is backed by a local **PostgreSQL** database via **Prisma**,
with **Redis** holding refresh-token state and the per-email login limiter. Full
endpoint list: [reference/API.md](../reference/API.md). Setup/reset/seed:
[DATABASE.md](DATABASE.md).

The tests (`npm test`) run against a separate `alumniconnect_test` database,
not mocks, and cover the security-sensitive rules explicitly: ownership checks,
department scoping, the approval gate, suspension taking effect immediately,
replayed refresh tokens.

### 7.2 Why Postgres, and why nothing else

Postgres handles the structured data *and* search, so a second system like
Elasticsearch was deliberately left out. Search today is a plain
case-insensitive substring match (name, company, title, location, skills),
which is exact-substring friendly ("goo" finds Google) and plenty fast at this
scale. See architecture doc §3.2 for the reasoning.

### 7.3 Email

The app sends real email through SMTP (Gmail by default). The full list of emails
and when each goes out is in [API.md](../reference/API.md#email). Sending happens in the
background with 3 attempts and never blocks or fails a request.

**Where the key goes** — `apps/api/.env` (git-ignored; `.env.example` shows the shape):

```
EMAIL_PROVIDER=smtp
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=you@gmail.com          # the sending account
SMTP_PASS=xxxxxxxxxxxxxxxx       # a Google *App Password* (Google Account → Security → 2-Step Verification → App passwords)
MAIL_FROM="AlumniConnect <you@gmail.com>"
APP_URL=http://localhost:5173    # used for links in emails
API_URL=http://localhost:4000    # used for unsubscribe links
```

Useful switches:

- `EMAIL_PROVIDER=console` (the default) sends nothing; the full email text is printed in the API terminal and kept in memory. Tests use this. In this mode, admin invitations also return a `devInviteLink` that the admin screen shows so you can test without a mailbox.
- `MAIL_DEV_REDIRECT=you@gmail.com` sends **every** email to that one address, with the real recipient in the subject (`[to: someone@…]`). Use it while the database holds fake people — mail to made-up addresses would bounce. Clear it to send to real recipients. The app refuses to start with it set when `NODE_ENV=production`.
- `DIGEST_HOUR` / `DIGEST_TIMEZONE` (default 8, `Asia/Dhaka`) set the daily "people are waiting for approval" reminder; `MESSAGE_EMAIL_DELAY_MINUTES` (default 10) is the wait before an unread-message email.
- The app refuses to boot with `EMAIL_PROVIDER=smtp` and no `SMTP_HOST/USER/PASS`.

#### Turning the dev redirect on and off

While `MAIL_DEV_REDIRECT` has an address, **every** email the app sends goes to that one inbox,
and the subject shows who it was really for, e.g. `[to: amara.okafor@diu.edu.bd] Your account has been approved`.

**To turn it off** (send each email to its real recipient):

1. Open `apps/api/.env`.
2. Empty the value (or delete / comment out the line):
   ```
   MAIL_DEV_REDIRECT=""
   ```
3. Restart the API so it reads the change (Ctrl+C in its terminal, then):
   ```bash
   cd apps/api && npm run dev
   ```

**To turn it back on**, put an address back and restart the API again:

```
MAIL_DEV_REDIRECT="your.inbox@gmail.com"
```

Before turning it off:

- **Fake addresses bounce.** The seeded demo people (Amara Okafor, Leo Fernandez, …) have made-up
  addresses; with the redirect off, mail to them bounces, and many bounces can get your sending
  Gmail account flagged. Turn it off only when the database holds real people, or after removing
  the demo accounts.
- **Production is protected.** The API refuses to start if `MAIL_DEV_REDIRECT` is set while
  `NODE_ENV=production`, so a live site can't redirect everyone's email by accident.
- **Want no email at all?** Set `EMAIL_PROVIDER="console"` instead: emails are printed in the API
  terminal and nothing is sent.

Check the setup any time (sends one real test email, never prints the password):

```bash
cd apps/api
npm run mail:test                       # to the sending account
npm run mail:test -- someone@example.com
```

Notes: the "unread message" and "comment" timers live in the API process, so a restart
drops any that were pending (the in-app notification still exists). Social emails respect
each member's choices under Settings → Email notifications. `EXPOSE_PLAINTEXT_SECRETS=true`
(dev only — the app refuses to start with it in production) additionally stores verification codes
in the database so you can read them in a DB browser.

### 7.4 The verification workflow

Two separate checks stand between registering and using the app:

1. **Email verification** — a 6-digit code (valid 15 minutes, 5 attempts).
2. **Admin approval** — an admin from the user's department approves (or rejects, which suspends the account). Until then the user sees only the "Awaiting approval" screen and is hidden from Discover and Search.

Department admins can later suspend and reactivate their department's users (with a recorded reason). Every approve/reject/suspend/reactivate, admin-account change and department change is written to an append-only audit log, visible per user (to department admins) and, trimmed to the action and who did it for user-related events, as the super admin's Activity tab.

### 7.5 What's NOT built yet

- **Email at scale** — sending is in-process with simple retries; a durable queue (Redis/BullMQ) is the upgrade if volume grows.
- **Reporting posts and content moderation.** The server endpoints exist and are tested, but there is no Report button in the app and the moderation queue is hidden from the admin screen. Add both back together.
- **Profile picture upload** — everyone shows a generated initials avatar.
- **Editing or deleting your own posts/comments.**
- **Real-time.** Messaging and notifications refresh by polling (every 8–20 s), not sockets.
- **Notification preferences, group chats, event tickets/galleries, department merging.**
- The lower-priority SRS modules: Resources, Achievements, Business Directory, Mentorship, Donations.
- **Deployment setup** — no Dockerfile, CI, or production config yet, and no automated frontend tests.

---

## 8. Version control

Git history runs from the original frontend-only prototype to today, on a single
`main` branch pushed to GitHub (`origin`). Commit whenever you finish a small,
working piece of work and describe *why* the change was made, not just what.

```bash
git log --oneline    # see the history so far
git status           # what's changed since the last commit
```

---

## 9. What's next (in order)

1. **Production email setup** — a sending domain with SPF/DKIM (or a transactional provider such as SES/Resend over the same SMTP settings) instead of a personal Gmail account (§7.3).
2. **Hardening for deployment** — rate limits on the other sensitive endpoints (only login has one, and it's set very high for development), security headers, production env template, Dockerfile and CI.
3. **Frontend tests** (end-to-end for register → approve → use, and the admin flows) and an accessibility pass.
4. **Reporting + moderation** — a Report button on posts, then un-hide the moderation queue.
5. **Smaller product gaps** — edit/delete own posts, profile pictures, "change password".

Whatever you add, follow the pattern that built everything so far: design the
Prisma change, build the module (routes → controller → service → repository),
write tests *before* calling it done, verify it in the browser against the real
database, then update [reference/API.md](../reference/API.md) and
[planning/MVP_ROADMAP.md](../planning/MVP_ROADMAP.md).

---

## 10. Troubleshooting

**`npm run dev` fails with "command not found: node"**
Node isn't installed or isn't on your PATH. Reinstall with `brew install node` (macOS) and open a new terminal.

**The frontend loads but nothing works / network errors in the console**
The backend probably isn't running. Start it in a second terminal (§4).

**`GET /health` (or any API call) fails with a database/Redis error**
Postgres or Redis isn't running locally. Check with `brew services list` — both should show `started`. See [DATABASE.md](DATABASE.md).

**"Too many login attempts, please try again later"**
The login limiter. In development it allows 500 per 15 minutes (`LOGIN_RATE_LIMIT_PER_IP` / `_PER_EMAIL` in `apps/api/.env`; use 5 in production). The per-IP counter lives in the API process, so restarting the API clears it; the per-email counter lives in Redis: `redis-cli --scan --pattern 'login-attempts:*' | xargs redis-cli del`.

**A new user can't log in or gets stuck on "Awaiting approval"**
Expected: log in as the matching department admin (or `admin@diu.edu.bd`) and approve them under Overview → Pending approval. For "verify your email", the code arrives by email (or, with `EMAIL_PROVIDER=console`, is printed in the backend's terminal; with `MAIL_DEV_REDIRECT` set it lands in that one inbox — §7.3).

**"This account has been suspended"**
An admin suspended it. A department admin of that person's department can reactivate it from the Users tab. (A suspended *admin* is reactivated by the super admin in the Administrators panel.)

**Registration says a department "is not a department of this university"**
Registration only accepts departments from the Department table. A super admin adds them under the Departments tab by picking the department's first admin from the existing admins (invite one under Administrators first if needed) (the seed creates four departments, only Computer Science has an admin).

**Changes to a file don't show up in the browser**
Check the terminal running `npm run dev` for a red error — Vite refuses to reload on a syntax error and shows it in the terminal and as a browser overlay.

**TypeScript complains about a type it can't find**
Usually a package needs installing, or `@types/<package>` is missing. Run `npm run typecheck` for the exact error and file/line.

**"Cannot find module '@/...'"**
The `@` shortcut points to `src/`. Check that the file exists at that path and the spelling matches exactly (case-sensitive).

**The page shows a blank white screen**
Open the browser's developer console (F12 → Console) — React prints the actual error there.

**Backend tests fail with a database connection error**
The test database (`alumniconnect_test`) probably doesn't exist, or `.env.test` is missing/wrong (`npm test` applies new migrations to it by itself). See [DATABASE.md](DATABASE.md).

**After pulling, the API says a column or table doesn't exist**
Your database is behind the code. `npm run dev:api` applies new migrations before it starts, so this usually means
the API was already running when you pulled: stop it and start it again, or run `npm run db:update` from the project
root. `npm run db:status -w apps/api` lists which migrations are applied.

**A member doesn't see a batch feed, or "Which batch are you in?" keeps showing**
They aren't in a batch yet. They can choose one once (feed, profile or the awaiting-approval screen), or their department
admin places them under People (filter "Not in a batch"). If the list is empty, the department admin hasn't created
batches yet (Batches tab).
