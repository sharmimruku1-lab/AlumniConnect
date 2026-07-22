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
Network/Connections, Communities/Feed). See
[AlumniConnect_Architecture_v1.0.md](../AlumniConnect_Architecture_v1.0.md)
§6.2 for the full endpoint map across all 19 SRS modules, and
[docs/MVP_ROADMAP.md](MVP_ROADMAP.md) for what's left and in what order.

---

## Auth

| Method | Path | Auth | Rate limited | Notes |
|---|---|---|---|---|
| `POST` | `/auth/register` | — | — | Creates the user + profile (status `REGISTERED`), sends a 6-digit verification code (see §7.3 of [GUIDE.md](../GUIDE.md) — it's logged to the server console, not emailed) |
| `POST` | `/auth/verify-email` | — | — | `{email, code}` → on success, sets status `EMAIL_VERIFIED` and returns tokens (auto-login) |
| `POST` | `/auth/resend-verification` | — | — | `{email}` → issues a new code; always 204, doesn't reveal whether the account exists |
| `POST` | `/auth/login` | — | ✅ 5/15min per-IP + per-email | `{email, password}` → tokens. Identical error message for wrong-password and unknown-email (timing-padded) |
| `POST` | `/auth/refresh` | refresh cookie | — | Rotates the refresh token; **replaying an already-rotated token revokes the whole session**, not just that token |
| `POST` | `/auth/logout` | refresh cookie | — | Revokes the current refresh-token family |
| `POST` | `/auth/forgot-password` | — | — | `{email}` → logs a reset token to the server console; always 204 |
| `POST` | `/auth/reset-password` | — | — | `{token, newPassword}` → changes the password, revokes every active session for that user |
| `PATCH` | `/auth/password` | ✅ | — | `{currentPassword, newPassword}` → same revoke-everywhere behavior as a reset |

## Profile

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/me` | ✅ | Full profile — the caller's own, always (no `:id` to spoof) |
| `PATCH` | `/me` | ✅ | Partial update — send only the fields changing |
| `GET` | `/alumni/:id` | ✅ | Public subset (no email/phone/studentId) of another user's profile. 404s unless that user is `EMAIL_VERIFIED` |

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
| `GET` | `/communities/mine` | ✅ | Returns the caller's own DEPARTMENT and BATCH community (lazily created on first access — see below) |
| `GET` | `/communities/:id/posts` | ✅ | Cursor-paginated. 403 if you're not a member of that community |
| `POST` | `/communities/:id/posts` | ✅ | `{text, isPoll?, options?}` (2–6 options if `isPoll`). 403 if not a member |
| `POST` | `/posts/:id/like` | ✅ | Idempotent (upsert) |
| `DELETE` | `/posts/:id/like` | ✅ | Idempotent |
| `POST` | `/posts/:id/comments` | ✅ | `{text}` |
| `POST` | `/posts/:id/vote` | ✅ | `{optionId}`. 409 if you've already voted in that poll, 400 if the post isn't a poll |

One `communities` table serves both DEPARTMENT and BATCH communities
(architecture §5.3 #1). **Membership is implicit** — you belong to the
DEPARTMENT community matching your own `profile.department` and the BATCH
community matching your own `profile.graduationYear`. There is no join/leave
flow, matching both the SRS and the existing prototype UI. Community rows
are created lazily the first time anyone in that department/batch is looked
up, not pre-seeded.

## System

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/health` | — | Checks Postgres and Redis are reachable; `503` if either is down |

---

## Explicitly not implemented

- Everything outside Auth/Profile/Career/Skills/Network/Communities/Feed —
  Jobs, Events, Admin, etc. (most of SRS Modules 5–19). Still mock data on
  the frontend.
- Post/comment editing or deletion, and admin moderation — no UI in this
  pass needs them (moderation arrives with the Admin module).
- Career Feed auto-publish (job changes/promotions posting automatically) —
  deliberately deferred to when the event bus and its privacy control land
  (docs/MVP_ROADMAP.md Stage 4).
- Follows (one-directional, no-approval-needed) — architecture §5.3 treats
  this as distinct from Connections, but no UI in this pass needs it, so the
  table isn't built yet.
- `POST /me/avatar` (file upload) — `avatarUrl` is a plain string field for
  now.
- Real-time (WebSocket/Socket.IO) — everything above is plain request/response.
