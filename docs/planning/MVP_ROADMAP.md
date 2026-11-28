# MVP Roadmap — what's left, in order

## What "MVP" means for this project

Not an invented target — the SRS defines it. **[AlumniConnect_SRS_v1.2.docx](../requirements/AlumniConnect_SRS_v1.2.docx) §8
Success Criteria** lists 9 statements that must be true for the project to be
considered successful. The architecture doc's
[§18.1 scope tiering](../architecture/AlumniConnect_Architecture_v1.0.md) maps those onto
14 of the 19 modules — the **Must** tier. That's the MVP.

**Must (MVP):** M1 M2 M3 M4 M5 M6 M7 M8 M9 M10 M11 M14 M18 M19
**Should (post-MVP):** M12 Resources, M13 Achievements, M15 Business Directory
**Could (cuttable):** M16 Mentorship, M17 Donations

---

## Progress against the 9 success criteria

| # | SRS §8 criterion | Status | Blocking modules |
|---|---|---|---|
| 1 | Alumni can register and verify their accounts | ✅ **Done** | — |
| 2 | Users can create and maintain professional profiles | ✅ **Done** | M2/3/4 |
| 3 | Alumni can connect with each other | ✅ **Done** | M7 |
| 4 | Department and batch communities function | ✅ **Done** | M5, M6 |
| 5 | Job and referral sharing is operational | ✅ **Done** | — |
| 6 | Messaging and notifications work reliably | ✅ **Done** | — |
| 7 | Event management supports RSVP and attendance | ✅ **Done** | — |
| 8 | Admin can manage users, departments, and reports | ✅ **Done** | — |
| 9 | Secure, responsive, scalable, user-friendly | 🟡 **Partial** | see §Cross-cutting |

**14 of 14 Must modules built** (M1–M8 all done, M8's Career Feed
auto-publish piece out of scope — see the Stage 4 note below; M19 +
Admin/RBAC done; M11 Jobs done; M14 Events done; M18 Notifications + M9
Messaging done) **· 8 of 9 criteria fully met. Only M10 Search remains.**

Honest read: the hardest *architectural* work is done (auth, sessions, the
layering pattern, the test harness, the DB conventions, and — as of Stage
4 — notification/messaging patterns too). What remains is Postgres
full-text search (M10) plus the cross-cutting items in §Cross-cutting.

---

## The accelerator: half the remaining work already has a UI

This is the single most useful fact for planning. The prototype built the
frontend for several modules before any backend existed, so those modules
need **backend + rewire only**, not design + build + wire:

| Module | UI status | What's actually needed |
|---|---|---|
| M7 Network | ✅✅ **Done** (`features/network/`) | — |
| M5/M6/M8 Communities + Feed | ✅✅ **Done** (`features/feed/`) | — |
| M19 Analytics + Admin | ✅✅ **Done** (`features/admin/`) | — |
| M10 Search | ✅✅ **Done** (`features/search/`) | — |
| M11 Jobs | ✅✅ **Done** (`features/jobs/`) | — |
| M14 Events | ✅✅ **Done** (`features/events/`) | — |
| M18 Notifications | ✅✅ **Done** (`features/notifications/`) | — |
| M9 Messaging | ✅✅ **Done** (`features/messaging/`) | — |

---

## Ordered plan

Each stage ends with something demonstrable. Follow the same pattern used for
Auth/Profile: Prisma schema → migration → routes/controller/service/repository
→ tests → rewire the frontend off `useAppStore` mock data.

### Stage 0 — Quick wins (do first, they're cheap) ✅ **Done**

Small gaps in already-"done" areas. Each is well under a day.

- [x] **Add a logout button.** Wired into `TopBar.tsx` as a real avatar menu
      (My Profile / Log out). Verified server-side revocation, not just a
      client-side redirect.
- [x] **Seed more than one user.** `prisma/seed.ts` now creates 20 users
      across departments/batches, reusing mockData.ts's existing mock
      names/avatars so the demo doesn't visibly change as more gets rewired.
- [x] **Decide the fake admin toggle's fate.** Removed in Stage 2 once real
      RBAC landed — `TopBar` now shows a real "Admin" link only when the
      logged-in session's actual role is `SUPER_ADMIN`/`DEPT_ADMIN`, and
      Login's demo "Log in as Department/Super Admin" button is gone (the
      seeded `admin@diu.edu.bd` / `cs.admin@diu.edu.bd` accounts log in
      through the normal form and land on `/app/admin` directly).

### Stage 1 — The social core (highest value per hour)

After this stage the product actually *is* an alumni network.

- [x] **M7 — Network / connections** · size **S** · ✅ **Done**
  - Table: `connections` (functional unique index on
    `LEAST/GREATEST(requesterId, addresseeId)` — hand-added to the migration
    SQL since Prisma's schema DSL can't express it, per architecture §5.3 #2).
    `follows` deferred — no UI consumes it yet (see docs/reference/API.md).
  - Endpoints built: `GET /discover` (cursor-paginated), `POST /connections`,
    `PATCH /connections/:id` (accept/reject, addressee-only — 403 for the
    requester and third parties, tested), `DELETE /connections/:id`,
    `GET /me/connections`, `GET /me/connection-requests` (with mutual count)
  - 11 tests, including the pair-index-in-both-directions case and the
    ownership check. Rewired: `NetworkScreen`, `DiscoverGrid` (with
    Load More pagination), `RequestsList`, `ConnectionsGrid`
  - Verified live: two real accounts, full discover → request → accept loop,
    confirmed via direct DB query at each step

- [x] **M5 + M6 + M8 — Communities, posts, feed** · size **L** · ✅ **Done**
  - Tables: `communities` (one table for both department and batch, per
    architecture §5.3 #1), `posts`, `comments`, `reactions`, `polls`,
    `poll_options`, `poll_votes`
  - Deviation from the original plan: **no `community_members` table, no
    fan-out-on-read.** Membership turned out to be simpler than architecture
    §5.3 #5 assumed — both the SRS and the existing prototype UI have no
    join/leave flow, so membership is *implicit* (your own department /
    graduation year) and each community's feed is just "posts WHERE
    communityId = X," not a personalized fan-out over a connection graph.
    Community rows are created lazily on first access. `feed_events` (for a
    LinkedIn-style cross-community activity feed) wasn't needed either, for
    the same reason.
  - Endpoints: `GET /communities/mine`, `GET/POST /communities/:id/posts`,
    `POST/DELETE /posts/:id/like`, `POST /posts/:id/comments`,
    `POST /posts/:id/vote` — all membership-gated (403 for non-members)
  - 10 tests, including the private-community boundary — this **un-skipped**
    one of architecture §17's six non-negotiable security tests
    (`security.ownership.test.ts`, previously N/A with no Communities module)
  - One real bug caught by the tests before it shipped: the repository
    initially fetched only the *viewer's own* poll vote per option, not the
    total count, which would have made every poll show 0% or 100% for every
    option regardless of how others voted. Fixed by adding a separate
    `_count` on total votes per option alongside the viewer-specific check.
  - Rewired: `FeedScreen`, `PostCard` (comment-open/draft-text state moved to
    local `useState`, since server data shouldn't hold UI-only flags)
  - Verified live: real post/like/comment/poll-vote across department and
    batch tabs, tab-switch correctly shows different posts per community,
    and the cross-department 403 confirmed via curl

**Milestone:** criteria 3 and 4 met. This is the point where the app stops
being a profile viewer and becomes a platform.

### Stage 2 — Admin, trust, and discovery

- [x] **M19 + Admin — analytics, verification queue, moderation** · size **M** · ✅ **Done**
  - Table: `reports` (not `moderation_reports`/`audit_logs` as originally
    planned — one table covers post-reporting + resolution audit trail via
    `status`/`resolvedById`/`resolvedAt`, no separate audit log needed at
    this scale). Extended `User` with `role` (already existed),
    `managedDepartment`, `reviewedAt`/`reviewedById`; extended `Post` with
    `deletedAt` for soft-delete-on-removal.
  - **Real RBAC, department-scoped.** `requireRole` middleware +
    `adminScope.ts`'s `getAdminScope`/`assertDepartmentInScope` — a
    `DEPT_ADMIN`'s scope is looked up fresh from the DB on every request,
    never trusted from the JWT. A CS Dept Admin acting on a Business
    resource (or a BATCH-kind community's report, which has no single
    department) is a 403, confirmed by dedicated tests and by un-skipping
    the non-negotiable test in `tests/security.ownership.test.ts`.
  - Endpoints: `GET /admin/stats`, `GET /admin/verification-queue`,
    `POST /admin/verification-queue/:userId/{approve,reject}`,
    `GET /admin/moderation-queue`,
    `POST /admin/moderation-queue/:reportId/{dismiss,remove}`,
    `POST /posts/:id/report` (feed module, to avoid a feed↔admin circular
    dependency — see docs/reference/API.md)
  - **Deviation, not upgraded:** the verification workflow stayed the
    simplified 2-state model (`REGISTERED → EMAIL_VERIFIED`) rather than
    architecture §8.2's full state machine — approve is a no-op status-wise
    (just marks `reviewedAt`), reject suspends. The full state machine
    wasn't needed to satisfy criterion 8 and can be revisited if a real
    department-first review queue (pre-`EMAIL_VERIFIED`) becomes necessary.
  - 7 tests (`tests/admin.rbac.test.ts`) plus the security-ownership test;
    2 real bugs caught before shipping: admin accounts leaking into their
    own verification queue and inflating alumni stats counts (both have
    `AlumniProfile` rows too) — fixed by filtering `role: 'ALUMNI'`
    everywhere those queries touch `AlumniProfile`/`User`.
  - Rewired: `AdminScreen` (stats, verification queue, moderation queue, all
    server state via `features/admin/adminApi.ts`); `RequireAdmin`,
    `TopBar`, `Sidebar` now read the real session role from `useAuthStore`,
    not a demo toggle — the demo toggle and `useAppStore`'s mock admin state
    were deleted entirely.
  - Verified live: seeded `admin@diu.edu.bd` (SUPER_ADMIN) and
    `cs.admin@diu.edu.bd` (DEPT_ADMIN, Computer Science) via `curl` and in
    the browser — CS admin's queue is CS-only, approving a user in the UI
    live-updates the list via query invalidation.

- [x] **M10 — Search** · ✅ **Done** (ILIKE substring match incl. skills + dept/batch filters, instead of tsvector; top-bar box submits to `/app/search`)
  - Postgres full-text search — **no Elasticsearch**. Architecture §10 has the
    exact `tsvector` generated-column SQL to copy.
  - Endpoint: `GET /search/alumni` with cursor pagination + filters
    (department, batch, year, company, skills, country, city)
  - New UI: a results page; make the existing `TopBar` search box functional

- [x] **Batches and batch moderators** · ✅ **Done** (added after the MVP plan)
  - Department admins create numbered batches ("51st batch"); members join one batch of their department,
    which has its own private feed (replacing the old university-wide graduation-year feed).
  - Department admins pick approved members as **batch moderators** (several per batch allowed). Moderators
    approve classmates, flag doubtful sign-ups to the admin, handle batch-feed reports, remove posts and
    comments, and pin an announcement. Members can now report posts; department admins got a Reports tab.
  - Tables `Batch`, `BatchModerator`; migration `20261128090000_add_batches_and_moderators` also moves the
    old data. Migrations now apply themselves on `npm run dev:api` / `npm test` (`npm run db:update` by hand).
  - Tests: `batch.moderators.test.ts` (14 cases).

**Milestone:** criterion 8 met ✅, criterion 9 materially advanced (real RBAC).

### Stage 3 — Content modules (formulaic, low risk)

Both are the same CRUD pattern you'll have done four times by now. Good
candidates to split between two people working in parallel.

- [x] **M11 — Jobs & referrals** · size **M** · ✅ **Done**
  - Tables: `JobPost`, `ReferralRequest` (one request per (job, requester)
    pair via `@@unique` — re-requesting after a decline isn't a flow the UI
    needs yet). Any authenticated user can post a job; only the poster can
    edit/delete it or see its referral requests (service-layer ownership
    check, 403 otherwise — same pattern as Career entries and Connections).
  - Endpoints: `GET/POST /jobs`, `GET/PATCH/DELETE /jobs/:id`,
    `POST /jobs/:id/referral-request` (400 on your own post, 409 on a
    duplicate request), `GET /jobs/:id/referral-requests` (poster-only)
  - 5 tests (`tests/jobs.test.ts`), covering ownership on
    edit/delete/referral-list and the self-referral/duplicate-referral
    rejections
  - Rewired: new `features/jobs/JobsScreen.tsx` (post form, board, inline
    referral-request with an optional note, and an owner-only expandable
    referral-requests panel) replaces the old static `RightRail` teaser
    data; `RightRail` itself now shows the 3 most recent real jobs with a
    "See all" link. `admin/stats.service.ts`'s `jobPosts` count is wired to
    `prisma.jobPost.count()` instead of the earlier stub.
  - Verified live: posted a job as one alumnus, requested a referral as a
    second, confirmed the poster's referral-requests panel shows it —
    cross-checked via `curl` against the real DB.
- [x] **M14 — Events** · size **M** · ✅ **Done**
  - Tables: `Event`, `EventRsvp` (one row per (event, user) — an upsert, not
    an append-only log, so flipping GOING→NOT_GOING doesn't leave stale
    rows). Deliberately no `event_tickets`/`event_gallery_items` — the SRS
    success criterion only names RSVP and attendance.
  - Endpoints: `GET/POST /events`, `GET/PATCH/DELETE /events/:id`,
    `POST /events/:id/rsvp` (upsert), `GET /events/:id/attendees`
    (currently-`GOING` users only). Any authenticated user can organize an
    event; only the organizer can edit/delete it (same ownership-check
    pattern as Jobs).
  - 5 tests (`tests/events.test.ts`): ownership on edit/delete, RSVP
    incrementing/decrementing the going count and attendee list, and
    upsert-not-duplicate on repeated identical RSVPs
  - Rewired: new `features/events/EventsScreen.tsx` (create form with a
    datetime picker, event list sorted soonest-first, three-way RSVP
    buttons, an expandable attendee panel) replaces the old static
    `RightRail` teaser data; `RightRail`'s "Upcoming events" card now shows
    the 3 soonest real events. `admin/stats.service.ts`'s `upcomingEvents`
    count is wired to `prisma.event.count()` filtered to `startAt >= now`.
  - Verified live: created an event, RSVP'd Going, confirmed the going
    count and attendee list updated immediately via query invalidation,
    and that it appears in the feed's `RightRail`.

**Milestone:** criteria 5 and 7 both met ✅.

### Stage 4 — Notifications & Messaging ✅ **Done**

- [x] **M18 + M9 — Notifications & Messaging, plain HTTP** · size **L** · ✅ **Done**
  - **Deviation from the original plan, decided deliberately:** no domain
    event bus, no Socket.IO, no Redis adapter. `Notification` rows are
    written directly at each trigger site (`connections.service.ts`,
    `jobs.service.ts`, `posts.service.ts`, `messaging.service.ts`) — with
    only four producers, a generic pub/sub bus would be an abstraction with
    nothing yet to abstract (see the comment on the `Notification` model in
    `schema.prisma`). The frontend polls (`refetchInterval`: 20s for
    notifications/conversations, 8s for an open message thread) instead of
    subscribing to a socket. This is exactly the de-risking move flagged
    lower in this doc ("the SRS criterion says reliable, not real-time") —
    taken now rather than discovered as a problem in week 20.
  - Tables: `Notification` (type, message, link, `readAt`); `Conversation`
    (one-on-one only — no `conversation_participants`/`message_receipts`,
    since a two-column `userAId`/`userBId` pair plus the same
    `LEAST/GREATEST` functional-unique-index pattern as `Connection` and
    `Community` covers it with no join table); `Message`.
  - **Not built:** `notification_preferences` (every trigger always fires,
    no per-type opt-out) and the Career Feed auto-publish privacy control
    from the original SRS review — that feature was never actually
    load-bearing for criterion 6 and doesn't depend on anything built this
    stage, so it stays explicitly out of scope rather than inheriting this
    stage's infrastructure by default.
  - Notification triggers wired: connection request received, connection
    accepted, job referral request received, post comment received, new
    message received.
  - Messaging constraint: starting a **new** conversation requires an
    `ACCEPTED` Connection between the two users (alumni-network messaging,
    not open DMs, per SRS Module 9) — enforced service-side, 403 otherwise.
    An existing conversation stays usable even if the connection is later
    removed.
  - Endpoints: `GET /notifications`, `POST /notifications/read`;
    `GET/POST /conversations`, `GET/POST /conversations/:id/messages`
  - 7 tests (`tests/notifications.test.ts`, `tests/messaging.test.ts`):
    notification firing on connection request/accept/referral, partial vs.
    mark-all-read, the connection-required gate on new conversations,
    idempotent conversation start (no duplicate row), and the 403 for a
    non-participant trying to read or send in someone else's conversation.
  - Rewired: new `features/notifications/NotificationsBell.tsx` (unread
    badge, dropdown, click-to-navigate-and-mark-read) replaces the
    decorative bell icon in `TopBar`; new
    `features/messaging/MessagesScreen.tsx` (conversation list + thread
    view, URL-driven active conversation via `?c=`) is a new `/app/messages`
    route; `ConnectionsGrid` gained a "Message" button that starts (or
    resumes) a conversation and navigates there.
  - Verified live: connected two real accounts via `curl`, sent a message
    through the UI, confirmed the recipient's bell badge, dropdown content,
    and mark-read-on-click all worked, and that the notification/conversation
    rows existed in the real DB throughout.

**Milestone:** criterion 6 met ✅. Only criterion 9 (partial) and M10 Search remain.

---

## Cross-cutting (criterion 9: "secure, responsive, scalable, user-friendly")

Not modules, but the 9th success criterion isn't met without them:

- [ ] **Frontend tests — currently zero.** The backend has 38; `apps/web` has
      none. At minimum: Playwright E2E for the five paths in architecture §17.
- [ ] **Accessibility pass** — WCAG 2.1 AA per §12. Keyboard nav, focus rings,
      contrast, `aria-live` on notifications.
- [ ] **Pagination everywhere** — the SRS explicitly requires it (Module 10 +
      NFR Performance). Cursor-based, per architecture §6.1. Build it into the
      feed and search from the start rather than retrofitting.
- [ ] **Turn off `EXPOSE_PLAINTEXT_SECRETS`** before any non-local deployment.
- [x] **Real email provider** — SMTP (Gmail) is built, see "Email" below. Still to do before launch: a proper sending
      domain (SPF/DKIM) or transactional provider, and clear `MAIL_DEV_REDIRECT`.
- [ ] **Restore drill** — architecture §15.4: test a database restore *once*
      before the final demo. An untested backup is a hypothesis.

---

## Scope reality check

Only **M10 Search** remains of the 14 Must-tier modules, plus the
cross-cutting items below for criterion 9. The plan above stayed ordered so
that stopping at any stage left something coherent, because each stage
completed whole criteria rather than half-wiring many — that held all the
way through.

**The Messaging de-risk paid off.** M9 shipped over plain HTTP with polling,
not Socket.IO/Redis — the SRS criterion says "messaging and notifications
work reliably," not real-time, and a conventional request/response
implementation satisfied it with a fraction of the risk. If real-time ever
becomes a real requirement, Socket.IO can be layered on afterward without
changing the data model (`Conversation`/`Message` don't encode transport).

Per architecture §18.1: **cut whole modules, never halves.** A finished
platform missing one module demos far better than a complete one where
several features are half-wired.

---

## Dummy-data sweep (post-MVP pass)

Removed every remaining fake: `lib/mockData.ts` deleted; login/register branding,
department/year dropdowns and the "N alumni connected" counter now come from
`GET /public/meta`; "Forgot password?" has real forgot/reset screens; the feed's
📎 Resource button shares a real link post (auto-linkified) and polls take custom
2–6 options instead of a hard-coded Yes/No; the top-bar search is functional.

## Admin accounts & approval gate (post-MVP pass)

- **Department admins** are created by a super admin from the admin screen (emailed an invitation link
  to set their own password; re-send/suspend from the same panel). **First super admin** via
  `npm run admin:create-super` — deliberately not reachable over HTTP.
- **Verification now gates access:** unapproved alumni see an "Awaiting approval" screen that opens by itself
  once an admin approves (admins' queues are department-scoped as before).
- Also fixed: admins leaked into the alumni Discover directory; `/app/*` had no logged-out guard.
- **User management:** admin Users tab — search, status filter, detail with activity counts, suspend (reason required)
  / reactivate, immediate effect even for live tokens, all recorded in an append-only audit log. Department admins are
  pinned to their department server-side.
- **Department management:** a real `Department` table is now the source of truth (backfilled from existing data).
  Super admins add, rename (cascades to profiles, admin scopes, community) and delete-when-empty; registration/admin
  assignment validate against it; users can no longer self-edit their department. A global Activity tab shows the audit log.
- Email delivery was added in the Email pass below.

## Role control & admin-only accounts (post-MVP pass)

Decisions applied (agreed in discussion):

- **Super admin ≠ user admin.** The super admin creates departments and department admins, and sees counts and a
  trimmed activity log. Approving, listing, suspending users and opening member profiles are **department-admin only**
  (the super admin gets 403).
- **Every department has an admin.** Creating a department requires its first admin (one transaction). A department
  may have several. The last *active* admin of a department can't be suspended or moved; an empty department can be
  deleted, which unassigns and suspends its admins. Departments without an admin are flagged "Admin required".
- **Admins are admin-only accounts:** no feed/jobs/events/messaging/search (`403 ADMIN_ONLY`), just the dashboard and Account
  settings. Admins are always created as new accounts, never promoted from members.
- **Account settings** (change password) for every user, including a department admin's first-login flow.

## Email (post-MVP pass)

Real SMTP email (Gmail app password; `EMAIL_PROVIDER=console|smtp`), branded HTML + plain-text templates, background
sending with 3 attempts, and a `MAIL_DEV_REDIRECT` safety so dev data can't mail real people.

- **Always sent (account):** verification code, password reset link, admin invitation link (replaces the handed-over
  temporary password; 7 days, single use), approved / declined / suspended / reactivated (no reason included).
- **Admin alerts:** "people are waiting for approval" to the department's active admins — immediately for the first
  applicant, then at most hourly with the current count, plus a daily 08:00 (Asia/Dhaka) reminder while anyone is pending.
- **Social (opt-out, per-category unsubscribe link):** connection request, request accepted, referral request, unread
  message (after 10 min, max one per conversation per hour), comments on your post (batched, **off by default**).
- **Guards:** resend-verification and forgot-password are limited to one email per address per minute (still 204).
- **Left for later:** a durable queue (pending unread-message timers are lost on API restart), bounce handling, and
  a production sending domain.

## Department admin can see their students' content (post-MVP pass)

- A department admin gets a read-only **Content** tab (posts with comments and polls, jobs, events) covering every post
  written by a student of their department — including in the shared batch feeds — plus an **Activity** section on each
  student (posts, comments, jobs, events/RSVPs, connections).
- Scoped by the author's department, enforced server-side; the super admin and members get 403. Private direct messages
  are deliberately not exposed. Admins still can't post, comment or react as members.
- Endpoints: `GET /admin/content/{posts,jobs,events}`, `GET /admin/users/:id/activity`.

## Admins as a pool, assigned by picking (post-MVP pass)

- Admins are invited first (department optional — "not assigned yet"), then departments **pick** them from a drop-down:
  "Add a department" takes a name and an existing admin (`POST /admin/departments {name, adminId}`), "+ Admin" assigns
  another (`PATCH /admin/admins/:id {department}`). No email is retyped.
- Server rules: only active admins can be picked; moving one away from a department where they are the only active admin
  is refused (409, nothing half-created). The picked admin is emailed "You now manage the … department".
- An unassigned admin sees a "not assigned yet" screen instead of errors.
