# API Reference

Base URL: `http://localhost:4000/api/v1` (configurable via `PORT`/`CORS_ORIGIN`
in `apps/api/.env`).

Every response uses one of two envelopes:

```json
// success
{ "data": { ... } }

// error
{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": {...}, "requestId": "req_..." } }
```

`requestId` on an error corresponds to a log line in the backend's terminal —
paste it when debugging.

Authenticated endpoints require `Authorization: Bearer <accessToken>`. The
access token expires after 15 minutes; `apiClient.ts` on the frontend handles
refreshing it automatically. The refresh token itself travels as an
`httpOnly` cookie, scoped to `/api/v1/auth` — it is never present in a JSON
response body and never touched by frontend JS directly.

This covers **only** what's implemented (Auth, Profile/Career/Skills,
Network/Connections, Communities/Feed, Admin/RBAC, Batches & moderators, Jobs/Referrals, Events,
Notifications, Messaging, Search, Public meta). See
[AlumniConnect_Architecture_v1.0.md](../architecture/AlumniConnect_Architecture_v1.0.md)
§6.2 for the full endpoint map across all 19 SRS modules, and
[docs/planning/MVP_ROADMAP.md](../planning/MVP_ROADMAP.md) for what's left and in what order.

---

## Auth

| Method | Path | Auth | Rate limited | Notes |
|---|---|---|---|---|
| `POST` | `/auth/register` | — | — | Creates the user + profile (status `REGISTERED`) and emails a 6-digit verification code |
| `POST` | `/auth/verify-email` | — | — | `{email, code}` → on success, sets status `EMAIL_VERIFIED` and returns tokens (auto-login) |
| `POST` | `/auth/resend-verification` | — | — | `{email}` → emails a new code; always 204, doesn't reveal whether the account exists. At most one email per address per minute |
| `POST` | `/auth/login` | — | ✅ 5/15min per-IP + per-email | `{email, password}` → tokens. Identical error message for wrong-password and unknown-email (timing-padded) |
| `POST` | `/auth/refresh` | refresh cookie | — | Rotates the refresh token; **replaying an already-rotated token revokes the whole session**, not just that token |
| `POST` | `/auth/logout` | refresh cookie | — | Revokes the current refresh-token family |
| `POST` | `/auth/forgot-password` | — | — | `{email}` → emails a reset link (valid 1 hour); always 204. At most one email per address per minute |
| `POST` | `/auth/reset-password` | — | — | `{token, newPassword}` → changes the password, revokes every active session for that user |
| `PATCH` | `/auth/password` | ✅ | — | `{currentPassword, newPassword}` → same revoke-everywhere behavior as a reset |

## Profile

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/me` | ✅ | Full profile — the caller's own, always (no `:id` to spoof) — plus `stats: {connections, posts}` |
| `PATCH` | `/me` | ✅ | Partial update — send only the fields changing |
| `GET` | `/alumni/:id` | ✅ | Another user's profile **with `career`, `skills` and `stats: {connections, posts}`**. A member sees the public subset (no email/phone/student ID) of any **approved member**; admin accounts are not part of the directory (404). A **department admin** may open **any member of their own department** whatever their status, and additionally gets `adminView` (email, phone, student ID, account state); other departments are 404. A **super admin** gets 403 for every member profile |

## Career timeline

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/me/career` | ✅ | Own entries, newest `startDate` first |
| `POST` | `/me/career` | ✅ | `{company, position, startDate, endDate?, employmentType?, description?}` |
| `PATCH` | `/me/career/:id` | ✅ | Partial update. 403 if the entry belongs to someone else |
| `DELETE` | `/me/career/:id` | ✅ | 403 if the entry belongs to someone else |

## Skills

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/skills` | ✅ | The global skill catalog (for autocomplete) |
| `GET` | `/me/skills` | ✅ | Own skills with proficiency |
| `POST` | `/me/skills` | ✅ | `{name, category, proficiency?}` — find-or-creates the catalog entry by name, then adds/updates it for the caller |
| `PATCH` | `/me/skills/:id` | ✅ | `{proficiency}`. 403 if the row belongs to someone else |
| `DELETE` | `/me/skills/:id` | ✅ | 403 if the row belongs to someone else |

## Network (connections)

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/discover` | ✅ | Cursor-paginated (`?cursor=&limit=`, default 20) alumni directory, excluding self. Each entry's `status` is `none`\|`requested`\|`incoming`\|`connected` relative to the caller |
| `POST` | `/connections` | ✅ | `{addresseeId}` → sends a request (`PENDING`). 400 if targeting yourself, 409 if a request/connection already exists in either direction |
| `PATCH` | `/connections/:id` | ✅ | `{status: 'ACCEPTED'\|'REJECTED'}`. **Only the addressee** may respond — 403 otherwise, including for the requester themselves |
| `DELETE` | `/connections/:id` | ✅ | Cancels a pending request or removes an existing connection. Either participant may call it; 403 for anyone else |
| `GET` | `/me/connections` | ✅ | Accepted connections, most recently updated first |
| `GET` | `/me/connection-requests` | ✅ | Incoming `PENDING` requests only, each with a computed mutual-connection count |

One row exists per connection pair regardless of direction, enforced by a
hand-written functional unique index on `LEAST/GREATEST(requesterId,
addresseeId)` — see the comment in `prisma/schema.prisma`'s `Connection`
model and its migration.

## Communities & Feed

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/communities/mine` | ✅ | `{department: {id, department}, batch: {id, batchId, number, label, graduationYear, canModerate} \| null}` — the caller's department feed and their batch's feed (lazily created on first access). `batch` is null until they're in a batch; `canModerate` is true for that batch's moderators |
| `GET` | `/communities/:id/posts` | ✅ | Cursor-paginated. On the first page, a moderator's **pinned** post comes first (`pinned: true`). Authors carry `isModerator` (badge). Removed posts and comments are hidden. 403 if you're not a member of that community |
| `POST` | `/communities/:id/posts` | ✅ | `{text, isPoll?, options?}` (2–6 options if `isPoll`). 403 if not a member |
| `POST` | `/posts/:id/like` | ✅ | Idempotent (upsert) |
| `DELETE` | `/posts/:id/like` | ✅ | Idempotent |
| `POST` | `/posts/:id/comments` | ✅ | `{text}` |
| `POST` | `/posts/:id/vote` | ✅ | `{optionId}`. 409 if you've already voted in that poll, 400 if the post isn't a poll |
| `POST` | `/posts/:id/report` | ✅ | `{reason}` (1–500 chars). Files an `OPEN` report: it goes to the feed's batch moderators (batch feed) and to the department admin — see Admin and Batches below |

One `communities` table serves both DEPARTMENT and BATCH communities
(architecture §5.3 #1). **Membership is implicit** — you belong to the
DEPARTMENT community matching your own `profile.department` and the BATCH
community of your own batch (`profile.batchId`, key `BATCH:<batchId>`). A batch
belongs to one department, so batch feeds are private to that department's
batch — the 51st batch of Computer Science and the 51st batch of Business are
different feeds. There is no join/leave flow. Community rows are created lazily
the first time anyone in that department/batch is looked up, not pre-seeded.

## Admin

**The two admin roles do different jobs.**

- **`DEPT_ADMIN`** does *all user-related work* — the approval queue, the user list and details
  (including contact details), suspend/reactivate, moderation — for **their own department only**.
  The scope is looked up fresh from the DB on every request (`apps/api/src/modules/admin/adminScope.ts`),
  never trusted from the JWT. Acting outside it is a 403, even by guessing another department's id.
- **`SUPER_ADMIN`** runs the university's *structure*: departments, department admins, university-wide
  counts and the activity log. They are **refused** (403) on every user-related route and on member
  profile pages.

**Admin accounts are admin-only.** Both roles get `403 ADMIN_ONLY` on every member feature (feed, jobs,
events, messaging, network, search, notifications, career/skills, `PATCH /me`). They may read `GET /me`,
use `/admin/*`, `/public/*`, `/auth/*`, and open member profiles they're entitled to (below). A department admin's *read* access to their students' content is via the `/admin/content/*` and `/admin/users/:id/activity` endpoints, all department-admin only (the super admin gets 403); private messages are never exposed.
A department admin whose department was deleted (unassigned) has no admin powers at all.

| Method | Path | Notes |
|---|---|---|
| `GET` | `/admin/stats` | Both roles. `{totalAlumni, activeUsers, jobPosts, upcomingEvents}`; alumni counts are scoped to the department for a `DEPT_ADMIN`, university-wide for the super admin |
| `GET` | `/admin/verification-queue` | **Department admin only.** Users with status `EMAIL_VERIFIED` and `reviewedAt: null` in their department, with `batch` ("51st batch" or null) and `flag` (`{by, note, at}` when a batch moderator flagged them, else null) |
| `POST` | `/admin/verification-queue/:userId/approve` | Marks reviewed; no status change (already `EMAIL_VERIFIED`) |
| `POST` | `/admin/verification-queue/:userId/reject` | Marks reviewed **and** suspends the account (`status: SUSPENDED`) — blocks subsequent login |
| `GET` | `/admin/moderation-queue` | **Department admin only.** Open reports on posts in their department's feed **and all its batch feeds**; each has `feed` ("Department feed" or "51st batch") |
| `POST` | `/admin/moderation-queue/:reportId/dismiss` | Marks the report `DISMISSED`, post untouched |
| `POST` | `/admin/moderation-queue/:reportId/remove` | Marks the report `REMOVED` and soft-deletes the post (`deletedAt`) — it disappears from feeds but the report stays as an audit record |

Filing a report (`POST /posts/:id/report` — `{reason}`, any authenticated
user) lives under Communities & Feed above, not here — it's owned by the
feed module to avoid a circular dependency between feed and admin (feed
already depends on nothing; admin depends on feed for post/community
lookups).

### Admin accounts (super admin only)

| Method | Path | Notes |
|---|---|---|
| `GET` | `/admin/admins` | All admins in the university |
| `POST` | `/admin/admins` | `{name, email, department?}` → invites a department admin. **`department` is optional**: leave it out (or empty) to add the admin to the pool as *not assigned yet* and assign them later; with a department it adds **another** admin to it (departments may have several). Email must be on the university domain and new — an existing member is never promoted. The new admin is **emailed an invitation link** (valid 7 days) to set their own password; no password is ever shown. Returns `{admin, invited: true, devInviteLink?}` — `devInviteLink` appears only with the console mail provider outside production. `mustChangePassword: true` means the invitation hasn't been accepted yet |
| `PATCH` | `/admin/admins/:id` | `{department?, status?: 'EMAIL_VERIFIED'\|'SUSPENDED'}`. Setting `department` **assigns** an unassigned admin or **moves** one; the admin is emailed "You now manage the … department". Suspending revokes their sessions and blocks `/admin` immediately. Department admins only; not yourself. **409 if it would leave the department without another active admin** (suspending or moving the last one). An unassigned admin needs a `department` to be reactivated |
| `POST` | `/admin/admins/:id/reset-password` | Locks the old password, ends their sessions and emails a fresh set-password link. Returns `{invited, devInviteLink?}` |

A department admin gets 403 on all of these. **Super admins are never created over HTTP** —
use `npm run admin:create-super -- --email … --name "…"` (optionally `SUPER_ADMIN_PASSWORD=…`;
otherwise a password is generated and printed once).

### User management (department admins only, pinned to their own department)

| Method | Path | Notes |
|---|---|---|
| `GET` | `/admin/users` | `?q=&state=active\|pending\|suspended\|unverified&batch=<batchId>\|none&cursor=&limit=`. `q` matches name, email, student ID; `batch=none` lists members not in a batch yet. Rows carry `batchId` and `batch`. A department admin only ever sees their own department |
| `GET` | `/admin/users/:id` | Profile details, activity counts (posts, comments, connections, jobs, reports against) and the audit history. 403 outside your department, 403 for admin accounts |
| `GET` | `/admin/users/:id/activity` | **Read-only** — that student's posts (with comments and poll results), comments, jobs, events created, RSVPs and connections (latest 25 of each; 100 connections). 403 outside your department |
| `GET` | `/admin/content/posts` | `?cursor=&limit=` — every post written by a student of your department (the department feed and its batch feeds), newest first, with comments, likes and poll results. Moderation-removed posts are excluded |
| `GET` | `/admin/content/jobs` | Job posts by your department's students, with referral-request counts |
| `GET` | `/admin/content/events` | Events created by your department's students, with going / interested counts |
| `POST` | `/admin/users/:id/suspend` | `{reason}` (required, 3–500 chars). Revokes sessions; the gate blocks any live token at once with `403 ACCOUNT_SUSPENDED`. 409 if already suspended |
| `POST` | `/admin/users/:id/reactivate` | `{note?}`. Also approves the account, so a rejected applicant can be let in |

Every approve/reject/suspend/reactivate and every admin-account change is written to an append-only
`AdminAuditLog` (a failed audit write fails the action). The history shows in the user detail.

### Department management & activity log (super admin only)

| Method | Path | Notes |
|---|---|---|
| `GET` | `/admin/departments` | Each department with alumni / pending counts, `admins` and `activeAdmins`, and `needsAdmin` (no active admin: nobody can approve its applicants) |
| `POST` | `/admin/departments` | `{name, adminId}` — **a department can't exist without an admin**, so it's created together with its first admin in one transaction. `adminId` picks an **existing** department admin (the UI's drop-down): they must be active, and can be moved from another department only if that department keeps another active admin (otherwise 409, and nothing is created). They're emailed that they now manage it; returns `{department, admin, invited: false}`. Alternatively `{name, admin: {name, email}}` invites a brand-new admin in the same step (returns `invited: true, devInviteLink?`). Exactly one of the two is required (400). 409 on a case-insensitive duplicate |
| `PATCH` | `/admin/departments/:id` | `{name}` — **rename cascades** in one transaction to alumni profiles, department-admin scopes and the department community (same community id, posts intact) |
| `DELETE` | `/admin/departments/:id` | 409 while it has members. Once empty it can be deleted: its admins are **unassigned and suspended** (sessions ended) |
| `GET` | `/admin/audit-log` | Latest 100 **admin** actions. User-related actions show only the action and who did it — never the member's name or the suspension reason. Batch moderators' actions are not included (they are members; their department admin reads them in `/admin/batch-activity`) |

`departments` is the canonical list: registration (`/auth/register`) and admin assignment reject names not
in it, `/public/meta` serves it, and `PATCH /me` no longer accepts `department` (it decides who reviews you).

### Batches and moderators

A **batch** belongs to one department and is identified by its number ("51st batch"; labels are built by
`platform/batchLabel.ts`, mirrored in `apps/web/src/lib/batch.ts`). A **batch moderator** is an approved
member (`role: ALUMNI`) with extra powers over one or more batches of their own department. Their powers are
looked up from the DB on every request (`modules/batches/moderatorScope.ts`): removing them, moving them to
another batch, archiving the batch or suspending them takes effect on the next request.

**Department admins** (403 for the super admin and members):

| Method | Path | Notes |
|---|---|---|
| `GET` | `/admin/batches` | `{unplacedMembers, batches: [{id, number, label, graduationYear, archived, memberCount, pendingCount, openReports, canDelete, moderators: [{id, name, avatar, since}]}]}`, newest number first |
| `POST` | `/admin/batches` | `{number (1–999), graduationYear?}`. 409 if that number already exists in the department |
| `PATCH` | `/admin/batches/:id` | `{number?, graduationYear?, archived?}`. Archived batches leave registration and pickers but keep members, feed and history |
| `DELETE` | `/admin/batches/:id` | Only when nobody is in it and nothing was posted in its feed (409 otherwise: archive it) |
| `GET` | `/admin/batches/:id/candidates` | `?q=` — approved, active members of the department who don't already moderate it, the batch's own members first (`inBatch`) |
| `POST` | `/admin/batches/:id/moderators` | `{userId}`. Emails and notifies them. 404 outside the department, 409 for pending/suspended members, archived batches, or an existing moderator |
| `DELETE` | `/admin/batches/:id/moderators/:userId` | Ends the role; emails and notifies them |
| `PUT` | `/admin/users/:id/batch` | `{batchId \| null}` — place or move a member. Moving ends their moderator role for the batch they leave |
| `GET` | `/admin/batch-activity` | The department's batch and moderator actions, newest first, with names (`actorIsModerator` marks a moderator) |

**Batch moderators** (any member; 403 `You are not a batch moderator` unless they moderate something, and 403
for anything outside their batches):

| Method | Path | Notes |
|---|---|---|
| `GET` | `/moderation/me` | `{department, batches: [{id, number, label, graduationYear, memberCount, pendingCount, openReports}]}` — empty `batches` for non-moderators (never 403; drives the nav) |
| `GET` | `/moderation/approvals` | People waiting for approval who chose one of their batches, with `flag` if flagged |
| `POST` | `/moderation/approvals/:userId/approve` | Approves (same email as an admin approval) |
| `POST` | `/moderation/approvals/:userId/flag` | `{note}` (3–500) — passes the decision to the department admin. Moderators can't reject |
| `GET` | `/moderation/reports` | Open reports on posts in their batch feeds |
| `POST` | `/moderation/reports/:id/dismiss` · `/remove` | Keep the post, or remove it (closes every open report on it) |
| `POST` | `/moderation/posts/:id/remove` | `{reason?}` — remove a post from their batch feed |
| `POST` · `DELETE` | `/moderation/posts/:id/pin` | Pin (replaces any other pinned post in that feed) or unpin |
| `POST` | `/moderation/comments/:id/remove` | Remove a comment under a post in their batch feed |
| `GET` | `/moderation/batches/:id/members` | Approved members of the batch, with `isModerator` |

**Members:** `POST /auth/register` takes an optional `batchId` (must be an active batch of the chosen
department). `PATCH /me` takes `batchId` **only while the member has no batch** (403 afterwards: the department
admin moves them). `GET /me` adds `moderates: ["51st batch"]`; `GET /alumni/:id` adds `batch` and `moderates`.

### Approval gate

`GET /me` and `/auth/login` return `approved`, `mustChangePassword`, `managedDepartment`. An
alumnus whose account no admin has approved yet (`reviewedAt` null) gets
`403 PENDING_APPROVAL` on everything except `/me` and `/public/*`, and is hidden from Discover,
Search and `/alumni/:id` until approved. Approval takes effect immediately (DB lookup, not JWT).

## Jobs & referrals

Any authenticated user may post a job; only the poster may edit/delete it or
see who requested a referral on it.

| Method | Path | Notes |
|---|---|---|
| `GET` | `/jobs` | Cursor-paginated, newest first |
| `POST` | `/jobs` | `{title, company, location?, type, description, applyUrl?}`. `type` is `FULL_TIME`\|`PART_TIME`\|`INTERNSHIP`\|`CONTRACT` |
| `GET` | `/jobs/:id` | 404 if it doesn't exist |
| `PATCH` | `/jobs/:id` | Partial update. 403 if you're not the poster |
| `DELETE` | `/jobs/:id` | 403 if you're not the poster |
| `POST` | `/jobs/:id/referral-request` | `{message}`. 400 on your own post, 409 if you've already requested one for this job |
| `GET` | `/jobs/:id/referral-requests` | Poster-only — 403 otherwise |

One referral request per (job, requester) pair, enforced by a `@@unique`
constraint — re-requesting after a decline isn't supported this pass (no UI
need for it yet).

## Events

Any authenticated user may organize an event; only the organizer may
edit/delete it. RSVP is an upsert — flipping status doesn't create a
duplicate row, and `NOT_GOING` simply drops out of the attendee list rather
than being tracked as a distinct "declined" state.

| Method | Path | Notes |
|---|---|---|
| `GET` | `/events` | Cursor-paginated, soonest (`startAt` ascending) first |
| `POST` | `/events` | `{title, description, location?, startAt, endAt?}` |
| `GET` | `/events/:id` | Includes `goingCount` and the caller's own `myStatus` (`GOING`\|`INTERESTED`\|`NOT_GOING`\|`null`) |
| `PATCH` | `/events/:id` | Partial update. 403 if you're not the organizer |
| `DELETE` | `/events/:id` | 403 if you're not the organizer |
| `POST` | `/events/:id/rsvp` | `{status}` — upserts the caller's RSVP, returns the updated event view |
| `GET` | `/events/:id/attendees` | Users currently `GOING`, in RSVP order |

## Notifications

Written directly at the point of each triggering action (a connection
request, an accepted connection, a job referral request, a post comment, a
new message) rather than through a generic event bus — see the `Notification`
model's comment in `schema.prisma`. The frontend polls every 20s
(`useNotificationsQuery`) rather than using a socket — "reliable," which is
what the SRS actually asks for, doesn't require real-time.

| Method | Path | Notes |
|---|---|---|
| `GET` | `/notifications` | Cursor-paginated, newest first. Response also includes a top-level `unreadCount` |
| `POST` | `/notifications/read` | `{ids: string[]}` marks specific notifications read, or `{all: true}` marks everything read |

## Messaging

One-on-one only — no group threads. Starting a **new** conversation requires
an `ACCEPTED` connection between the two users (this is alumni-network
messaging, not open DMs); an existing conversation stays usable even if the
connection is later removed. Plain HTTP with polling
(`useConversationsQuery`/`useMessagesQuery`, every 20s/8s) — the same
"reliable, not real-time" choice as Notifications, made explicitly to avoid
Socket.IO/Redis-adapter infrastructure the SRS success criterion doesn't
actually require.

| Method | Path | Notes |
|---|---|---|
| `GET` | `/conversations` | The caller's conversations, most-recent-message first, each with the other participant and a message preview |
| `POST` | `/conversations` | `{recipientId}` — finds or creates the conversation. 403 if you're not connected to them yet |
| `GET` | `/conversations/:id/messages` | Cursor-paginated, newest first (reverse for display). 403 if you're not a participant |
| `POST` | `/conversations/:id/messages` | `{text}`. 403 if you're not a participant. Notifies the other participant |

One conversation per pair regardless of who started it, enforced by the same
hand-written `LEAST/GREATEST` functional unique index pattern as `Connection`
and `Community` — see this migration's SQL.

## Search & public meta

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/search/alumni` | ✅ | `?q=&department=&gradYear=&batchId=&cursor=&limit=`. Results carry `batch` ("51st batch" or null). Case-insensitive substring match over name, company, title, department, city, country **and skills**; verified alumni only, excludes you; each result carries your connection `status` |
| `GET` | `/public/batches` | — | `?department=` — that department's active batches `[{id, number, label, graduationYear}]`, newest first (numbers only; drives the register screen and filters) |
| `GET` | `/public/meta` | — | University name, email domain, department list (defaults ∪ departments found on real profiles), grad years, verified-alumni count and a few avatars — drives the login/register screens |

## System

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/health` | — | Checks Postgres and Redis are reachable; `503` if either is down |

---

## Email

Delivered over SMTP (Gmail by default, see §7.3 of [GUIDE.md](../guides/GUIDE.md)); every
email has a plain-text part, and sending never blocks or fails the request (3 attempts: now, +10 s, +60 s).

| Email | Sent to | When |
|---|---|---|
| Verification code | the new user | sign-up; resend |
| Password reset link | the user | forgot-password |
| Admin invitation (set-password link, 7 days) | a new / re-invited department admin | super admin creates or re-invites them |
| People are waiting for approval | the department's active admins | first verified applicant immediately, then at most once an hour per department with the current count; plus a daily reminder at 08:00 (Asia/Dhaka) while anyone is still pending |
| Approved / declined / suspended / reactivated | the user | the matching admin action (never includes the admin's reason) |
| Connection request, request accepted, referral request | the recipient | immediately — opt-out per category |
| Unread message | the recipient | 10 minutes after the message if still unread; at most one per conversation per hour — opt-out |
| New comments on your post | the post's author | batched, at most one per post per hour — **off by default** |

Account emails (the first five rows) are always sent. Social emails go only to verified,
approved alumni who have not opted out, and carry a one-click unsubscribe link.

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/me/email-preferences` | ✅ | `{connections, referrals, messages, comments}` booleans (defaults true, true, true, **false**) |
| `PATCH` | `/me/email-preferences` | ✅ | Any subset of those booleans |
| `GET` | `/email/unsubscribe?token=` | signed token | Public page behind the link in each social email; turns that one category off |

---

## Explicitly not implemented

- Full-text (`tsvector`) search ranking — M10 ships as ILIKE substring match,
  which is simpler and fine at this scale.
- Group messaging — one-on-one only, see Messaging above.
- In-app notification preferences — only the *email* categories above can be
  turned off; every in-app notification trigger always fires.
- Event tickets and photo galleries (architecture §5.2's `event_tickets`,
  `event_gallery_items`) — the SRS success criterion only names RSVP and
  attendance, which don't need either.
- Post/comment editing or deletion by their own author — only admin removal
  of a reported post exists.
- Career Feed auto-publish (job changes/promotions posting automatically) —
  the domain-event-bus + privacy-control plan in the original roadmap Stage 4
  was dropped once notifications shipped as direct writes instead of a bus;
  this specific feature was never load-bearing for any success criterion and
  stays out of scope.
- Follows (one-directional, no-approval-needed) — architecture §5.3 treats
  this as distinct from Connections, but no UI in this pass needs it, so the
  table isn't built yet.
- `POST /me/avatar` (file upload) — `avatarUrl` is a plain string field for
  now.
- Real-time (WebSocket/Socket.IO) — everything above, including Notifications
  and Messaging, is plain request/response with polling. See docs/planning/MVP_ROADMAP.md.
