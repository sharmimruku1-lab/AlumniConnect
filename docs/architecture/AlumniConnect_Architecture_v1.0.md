# AlumniConnect — Technical Architecture Plan

**Version:** 1.0
**Derived from:** AlumniConnect_SRS_v1.2.docx
**Prepared for:** Ruku & Shuchi
**Status:** Draft for review

---

## 1. Guiding Principles

Five decisions shape everything below. They are driven by one constraint the SRS does not state but which dominates the design: **19 modules, a two-person team, one academic timeline.**

| # | Principle | Consequence |
|---|---|---|
| 1 | **Modular monolith, not microservices** | One deployable backend, internally partitioned into modules with hard boundaries. Microservices would cost more in ops than they return at this scale. |
| 2 | **One way to do each thing** | A single upload path, a single notification path, a single permission check. Repetition across 19 modules is the main source of security holes. |
| 3 | **Multi-tenancy in the schema from day one** | `university_id` on every tenant-scoped table now, even though v1 serves one university. Retrofitting it later is a full-schema migration. |
| 4 | **Boring, managed infrastructure** | Postgres does search. Redis does queues and pub/sub. No Elasticsearch, no Kafka, no Kubernetes. |
| 5 | **Type safety end to end** | TypeScript on both sides with a shared types package. On a codebase this wide, the compiler is the cheapest reviewer you have. |

---

## 2. High-Level Architecture

```mermaid
graph TB
    subgraph Client
        A[React SPA<br/>Vite + TS + Tailwind]
    end

    subgraph Edge
        B[Nginx / Platform Router<br/>TLS, gzip, static assets]
    end

    subgraph Application
        C[Express API<br/>REST + JWT]
        D[Socket.IO Gateway<br/>chat, notifications, presence]
        E[BullMQ Workers<br/>email, feed, digests, thumbnails]
    end

    subgraph Data
        F[(PostgreSQL 16<br/>relational + FTS)]
        G[(Redis 7<br/>cache, queues, pub/sub)]
        H[S3-compatible<br/>Object Storage]
    end

    subgraph External
        I[Email Provider]
        J[Stripe - test mode]
    end

    A -->|HTTPS| B
    B --> C
    B -->|WSS| D
    C --> F
    C --> G
    C --> H
    D --> G
    E --> F
    E --> G
    E --> I
    C --> J
    C -.enqueue.-> G
    G -.consume.-> E
    E -.publish.-> D
```

**Process topology.** The API, the Socket.IO gateway, and the workers are three processes from one codebase and one Docker image, started with different entrypoints. They share the domain layer and the database client. This gives independent scaling and crash isolation without the overhead of separate services.

---

## 3. Technology Stack

The SRS stack needs three corrections before it can be built.

### 3.1 Corrections to the SRS Stack

| SRS says | Problem | Decision |
|---|---|---|
| "Mongoose / Sequelize (ORM)" + "PostgreSQL" | Mongoose is a MongoDB ODM. It cannot talk to Postgres. | **Prisma** as the sole ORM. Drop Mongoose entirely. |
| No real-time technology named | Modules 9 and 18 require chat, read receipts, and live notifications. | **Socket.IO** + Redis adapter. |
| "JavaScript" | 19 modules with shared entities across module boundaries. | **TypeScript**, strict mode, both tiers. |

Prisma over Sequelize: generated types flow into the service layer, the migration workflow is a single reviewable SQL file per change, and the relation query API removes most hand-written joins. Sequelize is workable but costs more code for the same result.

### 3.2 Final Stack

| Layer | Choice | Rationale |
|---|---|---|
| Frontend | React 18 + **Vite** + TypeScript | Vite over CRA — CRA is deprecated and its dev server is slow at this size. |
| Styling | Tailwind CSS + Headless UI | Per SRS. Headless UI gives accessible primitives free. |
| Server state | **TanStack Query** | Caching, pagination, and invalidation for the whole read layer. Removes most manual loading/error code. |
| Client state | **Zustand** | Auth session and UI state only. Redux is unnecessary here. |
| Forms | React Hook Form + **Zod** | Zod schemas are shared with the backend — one validation definition per endpoint. |
| Routing | React Router v6 | Nested layouts, role-guarded routes. |
| Backend | Node.js 20 LTS + Express 4 + TypeScript | Per SRS. |
| ORM | **Prisma 5** | See above. |
| Database | **PostgreSQL 16** | Per SRS. Also provides full-text search and JSONB. |
| Cache / Queue / Pub-Sub | **Redis 7** | Socket.IO adapter, BullMQ backend, rate limiting, refresh-token revocation. |
| Jobs | **BullMQ** | Email, feed fan-out, thumbnails, digests. |
| Real-time | **Socket.IO 4** | Rooms, reconnection, and fallback handled for you. |
| Object storage | **S3-compatible** (AWS S3 / Cloudflare R2; MinIO locally) | Never store uploads on the app filesystem — it breaks on redeploy. |
| Validation | **Zod** | Shared frontend/backend. |
| Auth | JWT access + rotating refresh token | See §8. |
| Email | Resend or SendGrid | Always through the queue, never inline in a request. |
| Payments | **Stripe, test mode only** | Per SRS Module 17 note. No card data touches your servers. |
| Logging | **Pino** | Structured JSON, request-correlated. |
| Errors | Sentry (free tier) | Both tiers. |
| Testing | Vitest + Supertest + Playwright | See §17. |
| Containers | Docker + Docker Compose | Per SRS. |
| CI | GitHub Actions | Lint, typecheck, test, build on every PR. |

---

## 4. Backend Architecture

### 4.1 Layering

Four layers, strictly one-directional:

```
Route  →  Controller  →  Service  →  Repository  →  Prisma
         (HTTP only)   (business)   (data access)
```

- **Route** — path, HTTP verb, middleware chain (auth, RBAC, validation, rate limit).
- **Controller** — parses the validated request, calls one service method, shapes the response. No business logic, no database access.
- **Service** — all business rules, authorization decisions, transaction boundaries. Knows nothing about HTTP. This is where the tests concentrate.
- **Repository** — all Prisma queries for one aggregate. The only layer that imports the Prisma client.

**Two rules that keep this from decaying:**
1. A service may call another module's **service**, never another module's **repository**.
2. Anything that must happen in more than two modules (notifications, feed entries, audit) goes through the **domain event bus**, not a direct call. See §4.3.

### 4.2 Directory Structure

```
alumniconnect/
├── apps/
│   ├── api/
│   │   └── src/
│   │       ├── modules/
│   │       │   ├── auth/          # M1
│   │       │   ├── users/         # M2  profile
│   │       │   ├── careers/       # M3  timeline
│   │       │   ├── skills/        # M4
│   │       │   ├── communities/   # M5 + M6  (unified — see §5.3)
│   │       │   ├── posts/         # posts, comments, reactions, polls
│   │       │   ├── network/       # M7  connections + follows
│   │       │   ├── feed/          # M8
│   │       │   ├── messaging/     # M9
│   │       │   ├── search/        # M10
│   │       │   ├── jobs/          # M11
│   │       │   ├── resources/     # M12
│   │       │   ├── achievements/  # M13
│   │       │   ├── events/        # M14
│   │       │   ├── businesses/    # M15
│   │       │   ├── mentorship/    # M16
│   │       │   ├── donations/     # M17
│   │       │   ├── notifications/ # M18
│   │       │   ├── analytics/     # M19
│   │       │   └── admin/         # verification, moderation, user mgmt
│   │       ├── platform/          # cross-cutting, owned by no module
│   │       │   ├── auth/          # jwt, password, token store
│   │       │   ├── rbac/          # permission matrix + guards
│   │       │   ├── storage/       # the ONE upload path
│   │       │   ├── events/        # domain event bus
│   │       │   ├── queue/         # BullMQ setup
│   │       │   ├── realtime/      # Socket.IO server + registry
│   │       │   ├── mailer/
│   │       │   ├── logger/
│   │       │   └── errors/
│   │       ├── middleware/
│   │       ├── entrypoints/
│   │       │   ├── api.ts         # HTTP server
│   │       │   ├── realtime.ts    # Socket.IO server
│   │       │   └── worker.ts      # BullMQ workers
│   │       └── app.ts
│   └── web/
│       └── src/
│           ├── features/          # mirrors the API modules
│           ├── components/ui/     # design system primitives
│           ├── lib/               # api client, socket client, hooks
│           ├── routes/
│           └── stores/
├── packages/
│   ├── shared/                    # Zod schemas, DTO types, enums, constants
│   └── config/                    # eslint, tsconfig, prettier bases
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
└── docker-compose.yml
```

Each module folder holds `*.routes.ts`, `*.controller.ts`, `*.service.ts`, `*.repository.ts`, `*.schema.ts` (Zod), `*.events.ts`.

### 4.3 Domain Event Bus

Nine of the nineteen modules need to trigger a notification. Six need to write a feed entry. Wiring those directly produces a service layer where every method knows about every other module.

Instead, services emit typed events; subscribers react.

```typescript
// packages/shared/src/events.ts
export type DomainEvent =
  | { type: 'connection.requested';  actorId: string; targetId: string; requestId: string }
  | { type: 'connection.accepted';   actorId: string; targetId: string }
  | { type: 'career.entry.added';    actorId: string; entryId: string; isPromotion: boolean }
  | { type: 'post.created';          actorId: string; postId: string; communityId: string }
  | { type: 'job.posted';            actorId: string; jobId: string; departmentId: string }
  | { type: 'event.published';       actorId: string; eventId: string; audience: Audience }
  | { type: 'mentorship.requested';  actorId: string; mentorId: string; requestId: string }
  | { type: 'alumni.verified';       actorId: string; userId: string }
  | { type: 'message.sent';          actorId: string; conversationId: string; messageId: string };
```

Subscribers live in `notifications/`, `feed/`, and `admin/audit`. Handlers run **after** the emitting transaction commits, and long work is enqueued to BullMQ rather than executed inline.

This is the single highest-leverage structural decision in the plan: it is what stops nineteen modules from becoming nineteen tangled dependencies.

---

## 5. Data Model

### 5.1 Core Entity Diagram

```mermaid
erDiagram
    UNIVERSITY  ||--o{ FACULTY : has
    FACULTY     ||--o{ DEPARTMENT : has
    DEPARTMENT  ||--o{ BATCH : has
    DEPARTMENT  ||--o{ COMMUNITY : "backs"
    BATCH       ||--o{ COMMUNITY : "backs"

    USER        ||--|| ALUMNI_PROFILE : has
    USER        ||--o{ VERIFICATION_REQUEST : submits
    USER        ||--o{ CAREER_ENTRY : has
    USER        ||--o{ USER_SKILL : has
    SKILL       ||--o{ USER_SKILL : "referenced by"

    USER        ||--o{ CONNECTION : participates
    USER        ||--o{ FOLLOW : follows
    USER        ||--o{ COMMUNITY_MEMBER : joins
    COMMUNITY   ||--o{ COMMUNITY_MEMBER : has
    COMMUNITY   ||--o{ POST : contains

    POST        ||--o{ COMMENT : has
    POST        ||--o{ REACTION : has
    POST        ||--o| POLL : "may be"
    POLL        ||--o{ POLL_OPTION : has
    POLL_OPTION ||--o{ POLL_VOTE : receives

    USER        ||--o{ MEDIA_ASSET : uploads
    USER        ||--o{ FEED_EVENT : generates
    USER        ||--o{ NOTIFICATION : receives

    CONVERSATION ||--o{ CONVERSATION_PARTICIPANT : has
    CONVERSATION ||--o{ MESSAGE : contains
    USER         ||--o{ MESSAGE : sends
```

### 5.2 Entity Inventory

| Domain | Tables |
|---|---|
| Tenancy | `universities`, `faculties`, `departments`, `batches` |
| Identity | `users`, `alumni_profiles`, `refresh_tokens`, `email_verifications`, `password_resets`, `verification_requests` |
| Career | `career_entries`, `skills`, `user_skills`, `certifications` |
| Graph | `connections`, `follows` |
| Community | `communities`, `community_members`, `posts`, `comments`, `reactions`, `polls`, `poll_options`, `poll_votes` |
| Feed | `feed_events` |
| Messaging | `conversations`, `conversation_participants`, `messages`, `message_receipts` |
| Jobs | `job_posts`, `job_applications`, `referral_requests` |
| Resources | `resource_categories`, `resources` |
| Achievements | `achievements` |
| Events | `events`, `event_rsvps`, `event_tickets`, `event_gallery_items` |
| Business | `businesses` |
| Mentorship | `mentor_profiles`, `mentorship_requests`, `mentor_sessions` |
| Giving | `campaigns`, `donations` |
| System | `notifications`, `notification_preferences`, `media_assets`, `audit_logs`, `moderation_reports` |

### 5.3 Seven Schema Decisions Worth Defending

**1. Unify Modules 5 and 6 into one `communities` table.**
Department communities and batch communities have identical shape — members, posts, announcements, files. Two tables would mean two post tables, two comment tables, two permission paths, and every feature built twice.

```prisma
model Community {
  id           String        @id @default(uuid())
  universityId String
  type         CommunityType // DEPARTMENT | BATCH
  departmentId String?       // set when type = DEPARTMENT
  batchId      String?       // set when type = BATCH
  visibility   Visibility    // PUBLIC | PRIVATE  (batch = PRIVATE per SRS §6)
  name         String
  // ...
  @@index([universityId, type])
}
```

A check constraint enforces that exactly one of `departmentId` / `batchId` is set for the matching type.

**2. Store each connection as one row, not two.**
The classic bug is inserting both `(A,B)` and `(B,A)` and letting them drift out of sync. Store one row with a normalized uniqueness guarantee:

```sql
CREATE UNIQUE INDEX connections_pair_uniq ON connections (
  LEAST(requester_id, addressee_id),
  GREATEST(requester_id, addressee_id)
);
```

`requester_id` and `addressee_id` preserve who asked (needed to render "Accept/Reject"); the index makes a duplicate request in either direction impossible. Status: `PENDING | ACCEPTED | REJECTED | BLOCKED`.

**3. `connections` and `follows` are different tables.**
The SRS lists both "Follow Alumni" and "Send Connection Request". Follow is one-directional and needs no approval; connection is mutual and does. Conflating them makes the feed rules ambiguous.

**4. One `media_assets` table for every upload.**
Profile pictures, resources, event gallery images, message attachments, business logos. One table, one upload service, one validation rule — which is exactly how the SRS's file-type and size restriction (NFR §5, Modules 12 and 14) gets enforced everywhere instead of in the two places it was written down.

```prisma
model MediaAsset {
  id           String   @id @default(uuid())
  universityId String
  uploaderId   String
  storageKey   String   @unique   // S3 object key
  mimeType     String
  sizeBytes    Int
  checksum     String             // sha256, enables dedupe
  purpose      AssetPurpose       // AVATAR | RESOURCE | GALLERY | ATTACHMENT | LOGO
  scanStatus   ScanStatus         // PENDING | CLEAN | REJECTED
  createdAt    DateTime @default(now())
}
```

This closes the gap flagged in review: profile pictures (Module 2) inherit the restriction automatically.

**5. `feed_events` is fan-out-on-read.**
At university scale (thousands, not millions, of alumni) do **not** materialize a row per follower per event. Write one row per event and query it:

```sql
SELECT * FROM feed_events
WHERE actor_id = ANY($connection_ids)
  AND visibility = 'CONNECTIONS'
ORDER BY created_at DESC
LIMIT 20;
```

With an index on `(actor_id, created_at DESC)` this is fast well past the expected data volume, and it avoids a fan-out table that would dwarf every other table in the database. Revisit only if the connection graph gets genuinely large.

**6. Comments and reactions are polymorphic, deliberately.**
Posts, resources, achievements, and events are all commentable. A `comments` table with `entity_type` + `entity_id` trades away foreign-key integrity for one implementation instead of four. The trade is worth it here, but it must be paid for: deletions go through a service method that cascades, never through a raw delete.

```prisma
model Comment {
  id         String      @id @default(uuid())
  entityType EntityType  // POST | RESOURCE | ACHIEVEMENT | EVENT
  entityId   String
  authorId   String
  body       String
  parentId   String?     // one level of threading
  deletedAt  DateTime?
  @@index([entityType, entityId, createdAt])
}
```

**7. Soft-delete all user-generated content.**
`deletedAt DateTime?` on posts, comments, messages, resources. Moderation (§3.1, §3.2 of the SRS) requires that an admin can remove content and that the removal is auditable and reversible. Hard deletes make both impossible. Apply a Prisma middleware that excludes soft-deleted rows by default so this cannot be forgotten at each call site.

### 5.4 Indexing Plan

| Table | Index | Serves |
|---|---|---|
| `alumni_profiles` | GIN on `search_vector` | Module 10 |
| `alumni_profiles` | `(university_id, department_id, graduation_year)` | filtered search |
| `alumni_profiles` | `(current_company)`, `(country, city)` | facets |
| `feed_events` | `(actor_id, created_at DESC)` | feed read |
| `messages` | `(conversation_id, created_at DESC)` | chat pagination |
| `notifications` | `(user_id, read_at, created_at DESC)` | badge + list |
| `connections` | functional unique pair index | duplicate prevention |
| `community_members` | `(community_id, user_id)` unique | membership check |
| `job_posts` | `(university_id, deadline, created_at DESC)` | active listings |
| `posts` | `(community_id, created_at DESC) WHERE deleted_at IS NULL` | partial index |

---

## 6. API Design

### 6.1 Conventions

- Base path `/api/v1`. Version in the path from the start — free now, impossible to add later.
- Plural nouns, nesting only one level deep: `/communities/:id/posts`, then `/posts/:id/comments`.
- **Cursor pagination** on every list endpoint. Not offset — offset pagination skips and duplicates rows when data is inserted between page loads, which is exactly what a live feed does.

```
GET /api/v1/alumni?cursor=<opaque>&limit=20

{
  "data": [ ... ],
  "pageInfo": { "nextCursor": "eyJpZCI6...", "hasMore": true }
}
```

This implements the SRS's pagination requirement (Module 10, NFR Performance) as a platform-wide default rather than a per-endpoint afterthought.

- One error envelope, everywhere:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Graduation year must be between 1950 and 2030",
    "details": [{ "field": "graduationYear", "issue": "out_of_range" }],
    "requestId": "req_01HQ..."
  }
}
```

`requestId` is generated per request, attached to every log line, and shown in the UI error state. It turns "it broke" into a one-command log lookup.

### 6.2 Endpoint Map

| Module | Representative Endpoints |
|---|---|
| M1 Auth | `POST /auth/register` · `/auth/login` · `/auth/refresh` · `/auth/logout` · `/auth/verify-email` · `/auth/forgot-password` · `/auth/reset-password` · `PATCH /auth/password` |
| M2 Profile | `GET/PATCH /me` · `GET /alumni/:id` · `POST /me/avatar` |
| M3 Career | `GET/POST /me/career` · `PATCH/DELETE /me/career/:id` |
| M4 Skills | `GET /skills` · `POST/PATCH/DELETE /me/skills[/:id]` |
| M5/M6 Communities | `GET /communities` · `POST /communities/:id/join` · `GET/POST /communities/:id/posts` |
| Posts | `GET/PATCH/DELETE /posts/:id` · `POST /posts/:id/reactions` · `POST /posts/:id/comments` · `POST /polls/:id/vote` |
| M7 Network | `POST /connections` · `PATCH /connections/:id` · `DELETE /connections/:id` · `GET /me/connections` · `GET /alumni/:id/mutual` · `POST/DELETE /follows/:userId` |
| M8 Feed | `GET /feed` |
| M9 Messaging | `GET/POST /conversations` · `GET/POST /conversations/:id/messages` · `POST /messages/:id/read` (plus WebSocket, §7) |
| M10 Search | `GET /search/alumni` · `/search/jobs` · `/search/businesses` · `/search/resources` |
| M11 Jobs | `GET/POST /jobs` · `GET/PATCH/DELETE /jobs/:id` · `POST /jobs/:id/referral-request` |
| M12 Resources | `GET/POST /resources` · `GET /resources/:id/download` |
| M13 Achievements | `GET/POST /achievements` |
| M14 Events | `GET/POST /events` · `POST /events/:id/rsvp` · `GET /events/:id/attendees` · `POST /events/:id/gallery` |
| M15 Business | `GET/POST /businesses` · `GET /businesses/:id` |
| M16 Mentorship | `POST /me/mentor-profile` · `GET /mentors` · `POST /mentorship-requests` · `PATCH /mentorship-requests/:id` |
| M17 Donations | `GET /campaigns` · `POST /donations/intent` · `POST /webhooks/stripe` |
| M18 Notifications | `GET /notifications` · `POST /notifications/read` · `GET/PATCH /me/notification-preferences` |
| M19 Analytics | `GET /admin/analytics/overview` · `/departments` · `/engagement` · `/registrations` |
| Admin | `GET /admin/verification-requests` · `PATCH /admin/verification-requests/:id` · `GET/PATCH /admin/users/:id` · `POST /admin/moderation/:entityType/:id` |

---

## 7. Real-Time Architecture

This is the largest gap in the SRS: Modules 9 and 18 require live delivery, and no technology was specified.

```mermaid
sequenceDiagram
    participant C1 as Sender
    participant WS as Socket.IO Gateway
    participant API as API
    participant R as Redis Pub/Sub
    participant C2 as Recipient

    C1->>WS: connect (JWT in handshake)
    WS->>WS: verify token → join room user:<id>
    C1->>API: POST /conversations/:id/messages
    API->>API: persist message (tx)
    API->>R: publish conversation:<id>
    R->>WS: fan out to subscribed nodes
    WS->>C2: emit message:new
    C2->>API: POST /messages/:id/read
    API->>R: publish receipt
    R->>WS: fan out
    WS->>C1: emit message:read
```

**Design points.**

- **Writes go over HTTP, not the socket.** The socket is a delivery channel; REST remains the write path. This keeps validation, RBAC, rate limiting, and audit in one place instead of duplicated across two transports.
- **Auth at handshake.** The access token is verified on connect and the socket is bound to a user. Re-verify on token refresh; disconnect on expiry.
- **Room scheme:** `user:<id>` (notifications, receipts), `conversation:<id>` (chat), `community:<id>` (live post updates, optional).
- **Redis adapter** so multiple gateway processes stay coherent. Without it, two users on different processes cannot see each other's messages.
- **Presence** in Redis with a TTL heartbeat, not in Postgres. Presence writes are high-frequency and worthless if lost.
- **Delivery is best-effort; the database is the source of truth.** On reconnect the client refetches from `GET /conversations/:id/messages`. Never let a dropped socket event mean a lost message.

---

## 8. Authentication & Authorization

### 8.1 Token Strategy

| Token | Lifetime | Storage | Purpose |
|---|---|---|---|
| Access (JWT) | 15 min | Memory (Zustand) | Bearer on every API call |
| Refresh (opaque) | 7 days | `httpOnly` `Secure` `SameSite=Strict` cookie | Mints new access tokens |

Refresh tokens are **rotated** on every use and stored hashed in Redis. Reuse of an already-rotated token indicates theft and revokes the entire family. This is meaningfully stronger than the SRS's bare "JWT Authentication" and costs about forty lines.

The access token is deliberately not in `localStorage` — any XSS that gets past the CSP would otherwise exfiltrate a long-lived credential.

### 8.2 The Verification Workflow

The SRS gives both Super Admin ("Verify alumni accounts") and Department Admin ("Verify department alumni") this responsibility without ordering them. Resolution — a single state machine with department-first review and super-admin override:

```mermaid
stateDiagram-v2
    [*] --> REGISTERED
    REGISTERED --> EMAIL_VERIFIED : email link clicked
    EMAIL_VERIFIED --> PENDING_DEPT_REVIEW : profile + proof submitted
    PENDING_DEPT_REVIEW --> VERIFIED : Dept Admin approves
    PENDING_DEPT_REVIEW --> REJECTED : Dept Admin rejects (reason required)
    PENDING_DEPT_REVIEW --> VERIFIED : Super Admin override
    REJECTED --> PENDING_DEPT_REVIEW : user resubmits
    VERIFIED --> SUSPENDED : Admin action
    SUSPENDED --> VERIFIED : Admin reinstates
```

Department Admin is the default reviewer, since they hold the records. Super Admin can act at any point and handles departments with no assigned admin. Every transition writes an `audit_logs` row with actor, reason, and timestamp.

**Access before verification:** `EMAIL_VERIFIED` users may edit their own profile and nothing else. Read access to the directory, communities, and messaging requires `VERIFIED`. Enforce this in one middleware, not per route.

### 8.3 RBAC

Roles: `SUPER_ADMIN`, `DEPT_ADMIN`, `ALUMNI`, `STUDENT` (reserved — see §14).

Role alone is not sufficient. The subtle requirement is **scope**: a Department Admin for Computer Science must not moderate Business Administration. Every guard therefore answers two questions:

```typescript
// platform/rbac/guard.ts
export function authorize(action: Action, resourceType: ResourceType) {
  return async (req, res, next) => {
    const { user } = req;
    if (!hasPermission(user.role, action, resourceType)) {
      return next(new ForbiddenError());
    }
    // Scope check — the part that is easy to forget
    if (user.role === 'DEPT_ADMIN') {
      const scope = await resolveDepartmentScope(resourceType, req.params.id);
      if (scope !== user.departmentId) return next(new ForbiddenError());
    }
    next();
  };
}
```

Ownership checks (`is this my career entry?`) belong in the **service**, not the middleware, because they require loading the resource anyway.

### 8.4 Login Hardening

Absent from the SRS security list and worth adding:

- Rate limit `POST /auth/login` — 5 attempts per 15 min per IP **and** per email address. Per-IP alone is trivially bypassed; per-email alone lets one attacker lock out a known user.
- Exponential backoff, then a 15-minute soft lock with an email alert to the account owner.
- Identical response time and message for "unknown email" and "wrong password" — otherwise the endpoint is a user enumeration oracle.
- bcrypt cost factor 12 (per SRS; 12 is the current sensible floor).

---

## 9. File Upload Pipeline

One path, used by every module:

```mermaid
graph LR
    A[Client] -->|1. request| B[POST /uploads/presign]
    B -->|2. validate mime + size + purpose| C[Issue presigned PUT]
    C -->|3. direct upload| D[(S3)]
    A -->|4. confirm| E[POST /uploads/:id/confirm]
    E -->|5. verify actual object| F[Enqueue: sniff magic bytes,<br/>strip EXIF, thumbnail]
    F -->|6. mark CLEAN| G[(media_assets)]
```

**Why presigned URLs:** file bytes never pass through the Node process. A 10 MB upload does not occupy an Express worker, and the API stays responsive under concurrent uploads.

**Validation, per the SRS restriction:**

| Purpose | Allowed types | Max size |
|---|---|---|
| `AVATAR` | jpg, png, webp | 2 MB |
| `RESOURCE` | pdf, docx, pptx, jpg, png | 10 MB |
| `GALLERY` | jpg, png, webp | 5 MB |
| `ATTACHMENT` | pdf, docx, jpg, png | 10 MB |

Critically: **validate magic bytes server-side after upload, not the client-supplied MIME type or file extension.** A client can claim any content type. Assets stay `PENDING` and are not served until the worker confirms them `CLEAN`. Downloads are served via short-lived presigned GET URLs, never public bucket ACLs — otherwise a private batch community's photo gallery is world-readable to anyone with the URL.

---

## 10. Search (Module 10)

Postgres full-text search, not Elasticsearch. A separate search cluster to serve a few thousand alumni profiles is operational cost with no benefit at this scale.

```sql
ALTER TABLE alumni_profiles ADD COLUMN search_vector tsvector
  GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(full_name,'')),      'A') ||
    setweight(to_tsvector('english', coalesce(current_company,'')), 'B') ||
    setweight(to_tsvector('english', coalesce(job_title,'')),       'B') ||
    setweight(to_tsvector('english', coalesce(bio,'')),             'C')
  ) STORED;

CREATE INDEX alumni_search_idx ON alumni_profiles USING GIN (search_vector);
```

A generated column stays correct automatically — no trigger to maintain and no risk of the index drifting from the data. Structured filters (department, batch, graduation year, country, city, skills) are plain indexed `WHERE` clauses combined with the FTS predicate. Add `pg_trgm` for fuzzy name matching if typo tolerance is wanted.

---

## 11. Notifications (Module 18)

Three delivery channels from one event:

| Channel | Mechanism | Timing |
|---|---|---|
| In-app | `notifications` row + Socket.IO emit | Immediate |
| Email | BullMQ → provider | Immediate for high-signal, batched otherwise |
| Digest | Scheduled BullMQ job | Daily / weekly |

Every notification originates from a domain event (§4.3), so adding a notifiable action never means touching the notification module.

`notification_preferences` lets users opt out per category per channel. This is not optional polish — a platform that emails on every community post and offers no way to stop trains users to ignore all its email.

**Privacy control for Module 8.** The Career Feed auto-publishes company changes and promotions to connections. Publishing someone's job change before they have told their employer is a real harm, so:
- Each career entry carries `visibility`: `CONNECTIONS | COMMUNITY | PRIVATE`.
- A "share this update" toggle, **default off for company changes**, on for certifications and achievements.
- Feed events for a career entry are written only when the toggle is on.

This closes the consent gap identified in the SRS review.

---

## 12. Frontend Architecture

**Route structure**

```
/                      → landing (public)
/login, /register      → auth (public)
/verify-pending        → awaiting verification
/app                   → authenticated shell
  /feed                → M8
  /profile/:id         → M2, M3, M4, M13
  /network             → M7
  /communities/:id     → M5, M6
  /messages/:id?       → M9
  /jobs                → M11
  /events              → M14
  /resources           → M12
  /mentors             → M16
  /directory           → M15
  /search              → M10
/admin                 → role-guarded shell
  /verification        → §8.2 queue
  /users, /departments, /moderation, /analytics
```

**Data layer.** TanStack Query owns all server state, keyed by resource. A thin typed API client wraps `fetch`, injects the access token, and transparently retries once through `/auth/refresh` on a 401. No component ever calls `fetch` directly.

**Socket integration.** One socket instance in a React context. Handlers push into the Query cache via `setQueryData` rather than triggering refetches, so a new chat message costs no HTTP round trip.

**Accessibility.** The SRS Usability section names only responsiveness. Target **WCAG 2.1 AA**: semantic landmarks, keyboard-reachable interactive elements, visible focus rings, 4.5:1 contrast, labelled form controls, and `aria-live` on the notification toast. Headless UI supplies correct behaviour for the hard components (modal, menu, combobox) at no cost.

**Performance.** Route-level code splitting via `React.lazy`; virtualized lists (`@tanstack/react-virtual`) for feed, chat, and directory; `<img loading="lazy">` with explicit dimensions to prevent layout shift.

---

## 13. Security Implementation

Mapping every SRS security requirement to a concrete mechanism, plus the gaps found in review.

| Requirement | Implementation |
|---|---|
| JWT Authentication | Short access token + rotating refresh family (§8.1) |
| Password hashing | bcrypt, cost 12 |
| RBAC | Permission matrix + department scope guard (§8.3) |
| HTTPS | TLS at the edge; HSTS `max-age=31536000; includeSubDomains` |
| SQL injection | Prisma parameterizes everything. Raw SQL only via `$queryRaw` tagged templates — never string concatenation. |
| XSS | React escapes by default. **No `dangerouslySetInnerHTML`** on user content; if rich text is needed, sanitize with DOMPurify on write and on render. CSP without `unsafe-inline`. |
| CSRF | Access token in an `Authorization` header (not a cookie) makes the API immune by default. The refresh cookie is `SameSite=Strict` and its endpoint requires a custom header. |
| Input validation | Zod at the route boundary — reject before the controller runs. Same schema on the client for instant feedback. |
| File upload restriction | Presign allowlist + server-side magic-byte verification (§9) |
| *(added)* Rate limiting | `express-rate-limit` + Redis store; strict on auth, moderate on writes, generous on reads |
| *(added)* Brute force | Per-IP and per-account throttling with soft lock (§8.4) |
| *(added)* Security headers | Helmet: CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` |
| *(added)* IDOR | Every resource read filters by `university_id` and ownership in the repository, never trusting a path parameter alone. This is the most likely vulnerability class in a project this shape. |
| *(added)* Secrets | Never committed. `.env` locally, platform secret store in production. Rotate on any exposure. |
| *(added)* Dependencies | `npm audit` + Dependabot in CI |
| *(added)* PII in logs | Pino redaction on `password`, `token`, `authorization`, `email` |

---

## 14. Multi-Tenancy & the Student Role

Two items the SRS defers to future scope but which must be **designed for now**, because retrofitting either is a rewrite.

**Multi-university (SRS §7).** Every tenant-scoped table carries `university_id` from the first migration. A Prisma middleware injects the tenant filter into every query from the authenticated user's context. Today one row exists in `universities`; the day a second is added, no schema change is required. Cost now: one column. Cost later: a full-schema migration plus a data backfill.

**The Student role (SRS §2 vs Module 16).** The SRS lists Students as future scope but Module 16 already has "Students or junior alumni" booking mentoring sessions. Resolution:

- `Role` enum includes `STUDENT` from the start.
- v1 ships **no student registration path** — the role is unreachable.
- Module 16 v1 is scoped to **alumni-to-alumni** mentorship (junior alumni request senior alumni), which satisfies the module as written without opening a second user population.
- Enabling students later becomes a registration flow plus permission entries, not a data model change.

This removes the contradiction without expanding v1 scope.

---

## 15. Deployment & Infrastructure

### 15.1 Environments

| Env | Purpose | Hosting |
|---|---|---|
| Local | Development | Docker Compose — Postgres, Redis, MinIO, Mailpit |
| Staging | Supervisor demos, integration testing | Managed platform, free/hobby tier |
| Production | Final deployment | Managed platform or a single VM |

### 15.2 Recommendation

The SRS names "AWS / Azure". For a two-person academic project, deploy to a **managed platform — Railway, Render, or Fly.io**. Each gives you Postgres, Redis, container deploys, TLS, and logs behind one dashboard.

Do **not** build an ECS/EKS/Kubernetes setup. It is weeks of work that produces no feature, and the SRS's scalability requirement ("modular backend design", "schema supports future growth") is satisfied by the architecture, not by the orchestrator. If AWS specifically is required for academic reasons, use **Lightsail or a single EC2 instance running Docker Compose** behind Nginx with Certbot — same result, a fraction of the complexity.

The Docker image is identical across environments; only environment variables differ. That property is what makes the deployment target a late, reversible decision rather than an early, binding one.

### 15.3 CI/CD

```yaml
# .github/workflows/ci.yml — shape, not final
on: [push, pull_request]
jobs:
  verify:
    steps:
      - lint          (eslint)
      - typecheck     (tsc --noEmit)
      - test:unit     (vitest)
      - test:integration  (supertest against ephemeral postgres service)
      - build         (docker build)
  deploy:
    if: github.ref == 'refs/heads/main'
    steps:
      - prisma migrate deploy
      - deploy image
      - smoke test /health
```

Migrations run as a separate step **before** the new image goes live, and every migration must be backward-compatible with the currently running version — otherwise the deploy window is an outage window.

### 15.4 Backups

The SRS asks for "regular database backup". Concretely: managed daily automated snapshots with 7-day retention, plus a weekly `pg_dump` to object storage. **Restore must be tested at least once before the final demo** — an untested backup is a hypothesis, not a backup.

---

## 16. Observability

| Concern | Tool | Notes |
|---|---|---|
| Logs | Pino → platform log drain | JSON, `requestId` on every line, PII redacted |
| Errors | Sentry | Both tiers, source maps uploaded at build |
| Health | `GET /health` | Checks Postgres, Redis, storage reachability |
| Metrics | `GET /metrics` (optional) | Request count, latency, queue depth |
| Audit | `audit_logs` table | Every admin action: actor, target, before/after, reason |

`requestId` propagates from the HTTP header through the service layer into every log line and into the error response body. This single piece of plumbing is what makes production debugging tractable.

---

## 17. Testing Strategy

Coverage percentage is the wrong target for a two-person team. Test where a bug is expensive.

| Layer | Tool | What to cover |
|---|---|---|
| Unit | Vitest | Service-layer business rules: connection state machine, verification transitions, RBAC scope resolution, feed visibility. **Highest value per hour spent.** |
| Integration | Supertest + ephemeral Postgres | Auth flows, permission boundaries, pagination correctness, upload validation. |
| E2E | Playwright | Five paths only: register→verify→login; edit profile; send + accept connection; post to community; admin approves verification. |
| Manual | Checklist | Responsive breakpoints, keyboard navigation, screen reader spot-check. |

**Non-negotiable tests — write these first.** Every one is a place where a bug is a security incident rather than a defect:

1. A Department Admin cannot act on another department's resources.
2. An unverified user cannot read the alumni directory.
3. A user cannot edit another user's career entry, profile, or post.
4. A private batch community is invisible to non-members.
5. A refresh token cannot be replayed after rotation.
6. An upload with a spoofed MIME type is rejected.

---

## 18. Delivery Plan

Nineteen modules is a large scope for two people. Sequenced so that something demonstrable exists early and the riskiest work is de-risked before it is depended upon.

| Phase | Scope | Modules | Outcome |
|---|---|---|---|
| **0. Foundation** | Monorepo, Docker Compose, Prisma schema, CI, error/logging/config platform, **Socket.IO spike** | — | `docker compose up` runs everything |
| **1. Identity** | Registration, email verification, login, refresh, RBAC, verification workflow, admin queue | M1, admin | A verified user can log in |
| **2. Profile** | Profile CRUD, avatar upload (proves the upload pipeline), career timeline, skills | M2, M3, M4 | First real demo |
| **3. Graph & Discovery** | Connections, follows, mutuals, FTS search with filters and pagination | M7, M10 | Platform feels populated |
| **4. Communities** | Unified communities, posts, comments, reactions, polls, membership | M5, M6 | Core engagement loop |
| **5. Feed & Notifications** | Domain event bus, feed events, notification fan-out, preferences | M8, M18 | The bus proves itself before six modules depend on it |
| **6. Content** | Jobs and referrals, resource sharing, achievements | M11, M12, M13 | Content breadth |
| **7. Messaging** | Conversations, real-time delivery, receipts, attachments | M9 | Highest technical risk — spike from Phase 0 pays off |
| **8. Events** | Events, RSVP, tickets, attendance, gallery | M14 | |
| **9. Directory & Mentorship** | Business directory, mentor profiles, requests, sessions | M15, M16 | |
| **10. Giving** | Campaigns, Stripe test-mode checkout, admin tracking | M17 | |
| **11. Analytics** | Admin dashboard, aggregate queries, charts | M19 | |
| **12. Hardening** | Security pass, a11y pass, performance, seed data, docs, restore drill | — | Demo-ready |

**Two sequencing notes.** The Socket.IO spike sits in Phase 0 even though messaging ships in Phase 7 — real-time is the least familiar technology in the stack and finding its problems in week 1 is far cheaper than finding them in week 20. The domain event bus lands in Phase 5, immediately before the modules that depend on it, so it is validated by two consumers before six more arrive.

### 18.1 Scope Tiering

If the timeline compresses, cut in this order — the SRS's own Success Criteria (§8) define the floor:

| Tier | Modules | Rationale |
|---|---|---|
| **Must** | M1, M2, M3, M4, M5, M6, M7, M8, M9, M10, M11, M14, M18, M19 | Directly named in SRS §8 Success Criteria |
| **Should** | M12, M13, M15 | Substantial value, self-contained, low risk |
| **Could** | M16, M17 | Mentorship and payments are the two most cuttable — mentorship duplicates the connection flow conceptually, and donations add a third-party dependency for a feature no success criterion requires |

Cut whole modules, never halves. A finished platform missing two modules demos far better than a complete one where six features are half-wired.

---

## 19. Risk Register

| Risk | Impact | Mitigation |
|---|---|---|
| Scope: 19 modules, 2 people | High | Tiering (§18.1). Review scope at the end of every phase. |
| Real-time complexity underestimated | High | Phase 0 spike. HTTP writes only. DB is source of truth. |
| Permission bug exposes data across departments | High | Scope guard in one place (§8.3); six non-negotiable tests (§17) |
| N+1 queries degrade the feed | Medium | Prisma `include`, not per-row lookups. Log slow queries from Phase 0. |
| Polymorphic comments lose referential integrity | Medium | Cascade through a service method; a scheduled orphan-check job |
| Uploads exhaust storage or serve unsafe files | Medium | Presign + magic-byte check + per-user quota |
| Deploy-time migration breaks the running version | Medium | Backward-compatible migrations; expand/contract for column changes |
| Team member unavailable at a critical phase | Medium | Both work across the stack; no single-owner modules; PR review on everything |
| Seed data too thin to demo | Low | Faker-based seed script from Phase 2 — 500 alumni, 20 departments, populated communities |

---

## 20. Open Decisions

Items requiring a call before Phase 1 closes:

1. **Rich text in posts?** Plain text plus links is dramatically cheaper than a sanitized rich-text pipeline. Recommend plain text for v1.
2. **Email provider** — Resend (simpler API) vs SendGrid (higher free tier).
3. **Mentor session scheduling** — internal slot picker vs an external calendar link. Recommend external link for v1; the SRS lists Google Calendar integration as future scope anyway.
4. **Deployment target** — confirm whether AWS is an academic requirement or whether a managed platform is acceptable (§15.2).
5. **Requirement IDs** — the SRS has none, so this plan cannot yet cite them. Adding `FR-x.y` / `NFR-x.y` to the SRS would make the traceability matrix mechanical rather than manual.

---

## Appendix A — SRS Coverage

| SRS Section | Addressed in |
|---|---|
| §3 User Roles | §8.3 RBAC, §14 Student role |
| §4 Modules 1–19 | §4.2 module map, §6.2 endpoints, §18 phasing |
| §5 Performance | §6.1 cursor pagination, §5.4 indexes, §12 virtualization |
| §5 Security | §13 (full mapping, plus six additions) |
| §5 Reliability | §15.4 backups, §16 logging, §6.1 error envelope |
| §5 Scalability | §4 modular monolith, §14 tenancy, §3 process split |
| §5 Usability | §12 responsive, a11y, code splitting |
| §5 Maintainability | §4.1 layering, §6.1 REST conventions, §17 testing |
| §6 Tech Stack | §3 (with three corrections) |
| §7 Future Enhancements | §14 tenancy, §3 versioned API, §4.3 event bus |
| §8 Success Criteria | §18.1 Must tier |

## Appendix B — Review Items Resolved

Issues raised against SRS v1.2 and where this plan answers them:

| Issue | Resolution |
|---|---|
| Mongoose paired with PostgreSQL | §3.1 — Prisma only |
| Students future-scope vs Module 16 present-tense | §14 — role reserved, M16 scoped alumni-to-alumni |
| Super Admin / Dept Admin verification overlap | §8.2 — explicit state machine, department-first with override |
| No data model in the SRS | §5 — ER diagram, entity inventory, indexing plan |
| Real-time technology unspecified | §7 — Socket.IO + Redis adapter |
| Notification delivery channel unspecified | §11 — in-app, email, digest, with preferences |
| Career Feed has no privacy control | §11 — per-entry visibility, default off for company changes |
| Profile pictures outside the upload restriction | §5.3 #4, §9 — unified `media_assets`, one validation path |
| No accessibility requirement | §12 — WCAG 2.1 AA |
| No concurrency or uptime target | §15, §16 — open for the team to set; instrumentation in place to measure |
| No login rate limiting | §8.4 — per-IP and per-account throttling |
| No requirement IDs | §20 #5 — recommended as an SRS amendment |
