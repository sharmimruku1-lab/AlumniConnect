# MVP Roadmap — what's left, in order

## What "MVP" means for this project

Not an invented target — the SRS defines it. **[AlumniConnect_SRS_v1.2.docx](../AlumniConnect_SRS_v1.2.docx) §8
Success Criteria** lists 9 statements that must be true for the project to be
considered successful. The architecture doc's
[§18.1 scope tiering](../AlumniConnect_Architecture_v1.0.md) maps those onto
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
| 6 | Messaging and notifications work reliably | ❌ | M9, M18 |
| 7 | Event management supports RSVP and attendance | ✅ **Done** | — |
| 8 | Admin can manage users, departments, and reports | ✅ **Done** | — |
| 9 | Secure, responsive, scalable, user-friendly | 🟡 **Partial** | see §Cross-cutting |

**11 of 14 Must modules built** (M1–M8 all done, M8's Career Feed
auto-publish piece deferred to Stage 4 as planned; M19 + Admin/RBAC done;
M11 Jobs done; M14 Events done) **· 7 of 9 criteria fully met.**

Honest read: the hardest *architectural* work is done (auth, sessions, the
layering pattern, the test harness, the DB conventions). What remains is
mostly repetition of an established pattern — plus two genuinely new
technical problems (real-time messaging, full-text search).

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
| M10 Search | 🟡 Search box exists but is **decorative** (no handler) | Backend + results UI |
| M11 Jobs | ✅✅ **Done** (`features/jobs/`) | — |
| M14 Events | ✅✅ **Done** (`features/events/`) | — |
| M18 Notifications | 🟡 Bell icon is decorative | Backend + dropdown UI |
| M9 Messaging | ❌ Nothing | Backend + real-time + full UI |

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
    `follows` deferred — no UI consumes it yet (see docs/API.md).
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
    dependency — see docs/API.md)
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

- [ ] **M10 — Search** · size **S–M**
  - Postgres full-text search — **no Elasticsearch**. Architecture §10 has the
    exact `tsvector` generated-column SQL to copy.
  - Endpoint: `GET /search/alumni` with cursor pagination + filters
    (department, batch, year, company, skills, country, city)
  - New UI: a results page; make the existing `TopBar` search box functional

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

### Stage 4 — Cross-cutting and highest-risk (last, deliberately)

- [ ] **Domain event bus** · size **S** — architecture §4.3
  - Build this *before* notifications, not after. Nine modules eventually need
      to fire notifications; wired directly that's an unmaintainable tangle.
- [ ] **M18 — Notifications** · size **M**
  - Tables: `notifications`, `notification_preferences`
  - Subscribes to the event bus. In-app first; email can stay stubbed.
  - **Include the Career Feed privacy control** flagged in the original SRS
    review: per-entry visibility, share-toggle **default off** for company
    changes. Auto-publishing someone's job change before they've told their
    employer is a real harm.
  - New UI: notification dropdown on the (currently decorative) bell icon
- [ ] **M9 — Messaging** · size **L**, **highest technical risk**
  - Tables: `conversations`, `conversation_participants`, `messages`,
    `message_receipts`
  - Socket.IO + Redis adapter (architecture §7). Writes go over **HTTP**, not
    the socket — the socket is a delivery channel only, so validation/RBAC/
    rate limiting stay in one place.
  - New UI: conversation list + thread view — the largest single UI build left

**Milestone:** criterion 6 met. **MVP complete.**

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
- [ ] **Real email provider** — currently a console stub
      (`platform/mailer/consoleMailer.ts`). One file changes.
- [ ] **Restore drill** — architecture §15.4: test a database restore *once*
      before the final demo. An untested backup is a hypothesis.

---

## Scope reality check

10 modules remain for a two-person team. That is a lot — and the plan above is
ordered so that stopping early still leaves something coherent, because each
stage completes whole criteria rather than half-wiring many.

**If the timeline compresses, the highest-leverage de-risk is M9 Messaging.**
It's the largest UI build *and* the only module needing infrastructure nobody
has used yet (Socket.IO, Redis pub/sub, a second server process). The SRS
criterion says "messaging and notifications work reliably" — it does **not**
say real-time. A conventional request/response implementation (send via
`POST`, poll or refetch on an interval) satisfies the criterion with a
fraction of the risk, and Socket.IO can be layered on afterward without
changing the data model. Consider taking that route deliberately rather than
discovering the complexity in week 20.

Per architecture §18.1: **cut whole modules, never halves.** A finished
platform missing two modules demos far better than a complete one where six
features are half-wired.
