# AlumniConnect — 10-minute supervisor demo script

**Goal:** Show the core value of the product (trusted DIU alumni network + clear role-based governance), not every screen.

**Before you start (2 minutes prep):**
1. App running: web `http://localhost:5173`, API healthy.
2. Two browser profiles (or one normal window + one private window).
3. Log out of any leftover session.
4. Have this cheat sheet open on a second screen.

**Password for all seeded accounts:** `Password123!`

| Persona | Email | What they represent |
|---|---|---|
| Alumnus + batch moderator | `amara.okafor@diu.edu.bd` | Primary member journey + batch moderation |
| Another alumnus (for connect/message) | `leo.fernandez@diu.edu.bd` | Connection / messaging partner |
| Department admin | `cs.admin@diu.edu.bd` | Approvals, users, batches (Computer Science) |
| Super admin | `admin@diu.edu.bd` | University structure only |

**Recommended browser layout**
- **Window A:** Amara (member)
- **Window B (private):** CS department admin

---

## One-sentence pitch (say this first — ~20s)

> “AlumniConnect is a DIU alumni platform where graduates can reconnect and help each other with jobs and mentoring, while department admins and batch moderators keep the community verified and safe.”

---

## Timed flow (10 minutes)

### 0:00–0:45 — Problem → solution

**Say:**
> “After graduation, classmates scatter. People still need batch mates for referrals, jobs, and events — but public social apps are noisy and unverified. AlumniConnect solves that with a university-scoped network: every member is email-verified and approved by their department before they appear to others.”

**Show:** Login page branding (university name / DIU domain). Do not linger.

---

### 0:45–3:30 — Member value (Window A → Amara)

**Login:** `amara.okafor@diu.edu.bd` / `Password123!`

#### 1) Feed — department + batch (45s)

**Click:** Feed. Switch **Department** vs **batch** tab if both exist.

**Say:**
> “Once approved, a member lands on the feed. They see their department community and their own batch community — for example the 50th batch — so day-to-day talk stays with the right people.”

**Show briefly:** one post / poll / like or comment if already present. If empty, compose a short post: “Happy to mentor juniors for interviews.”

#### 2) Profile — identity & career (40s)

**Click:** My Profile → About / Career / Skills tabs.

**Say:**
> “Each person builds a professional profile: about, career timeline, and skills. When someone posts or appears in Discover, others can open this profile — that is how trust and mentoring start.”

#### 3) Network — Discover with filters (50s)

**Click:** Network → Discover.  
**Filter:** Department = Computer Science, then a batch / Class of 2020.

**Say:**
> “Discover is the alumni directory. Members can search by department and batch, not just scroll endlessly. Connection requests keep networking intentional.”

**Do:** Send a connect request to Leo if not already connected (or show Connected / Requested state).

#### 4) Search → Messages → Jobs → Events (70s total, keep light)

| Click | Seconds | Line to say |
|---|---:|---|
| Top search / Search | 20 | “Search supports name, company, skill, plus department, batch and year.” |
| Messages (if connected) | 15 | “Messaging is only between accepted connections — not open spam.” |
| Jobs | 20 | “Members can post openings and request referrals from the poster.” |
| Events | 15 | “Events support create and RSVP — Going, Interested, Can’t go.” |

**If time is tight:** show Jobs + Events titles only; do not create new ones.

---

### 3:30–6:30 — Governance: department admin (Window B)

**Logout Amara or switch to private window.**  
**Login:** `cs.admin@diu.edu.bd` / `Password123!`

**Say:**
> “Admin accounts are separate from member accounts. A department admin cannot post as a student — they run the department: people, batches, and safety.”

#### 1) Overview — approvals (50s)

**Click:** Overview / pending approvals if any are waiting.

**Say:**
> “New sign-ups verify email, then wait here. Until a department admin or batch moderator approves them, they cannot use the network. That is our trust gate.”

**Do (if someone is pending):** Approve one person live. Mention: “They also get an email notification when SMTP is configured.”

#### 2) Users — search & batch filter (45s)

**Click:** Users. Filter by status and batch.

**Say:**
> “I can find people by name or status, filter by batch, open a profile with activity, place them in a batch, or suspend with a written reason that is audited.”

#### 3) Batches — structure of the department (50s)

**Click:** Batches.

**Say:**
> “Batches live inside a department — 50th, 51st, and so on. The department admin creates them and can assign batch moderators from approved members. Moderators help approve classmates and keep the batch feed clean; suspending still stays with the admin.”

#### 4) Content / Reports (30s, optional if time)

**Say:**
> “The admin can also review department content and reports read-only for oversight — private messages stay private.”

---

### 6:30–8:00 — Super admin = structure only (Window B or same)

**Logout CS admin.**  
**Login:** `admin@diu.edu.bd` / `Password123!`

**Say:**
> “The super admin does not manage individual students. Their job is university structure: departments and department admins. That separation of duties is intentional for a campus deployment.”

**Show:** Departments list / Administrators invite or assign dropdown.  
**Do not** try to open Users — super admin should not have student management.

---

### 8:00–9:00 — Closing the loop (optional live path)

Pick **one** of these if time remains:

**Option A — Trust loop (strongest story)**  
1. In a third window, start Register for a fake `something@diu.edu.bd` (or skip actual register if email is slow).  
2. Explain: verify email → pending screen → admin/moderator approve → full app.

**Option B — Moderator story (with Amara)**  
1. Log back in as Amara.  
2. Say she moderates her batch: she can help approve batch classmates and handle batch-feed reports without being a full department admin.

**Option C — If running late**  
Skip live register; only narrate the trust loop using the Roles table language.

---

### 9:00–10:00 — Wrap-up for the supervisor

**Say:**
> “To summarize the core value:  
> 1) **Verified community** — university email, approval before discovery.  
> 2) **Useful alumni network** — profiles, connections, messages, jobs, events.  
> 3) **Department-native structure** — batches, moderators, and admins with clear boundaries.  
> 4) **Safe operations** — reports, suspend with reason, audit trail, emails for important account events.  
>  
> What we built is not a generic social clone — it is a role-aware campus alumni system.”

**Invite questions.** Have answers ready:

| Likely question | Short answer |
|---|---|
| Why can’t super admin approve users? | Separation of duties: structure vs people ops. |
| Why can’t admins use the feed? | Admin accounts are ops tools; members own social activity. |
| Is data university-scoped? | Yes — one university tenancy in this MVP (DIU). |
| What’s next? | Deeper analytics, richer mentoring workflows, production hardening. |

---

## Spoken script (almost word-for-word)

Use this if you want a continuous talk. Pause where it says **[SHOW]**.

> Good morning. Today I’m presenting AlumniConnect — a web platform for Daffodil International University alumni.  
>  
> The problem is simple: after graduation, classmates lose a trusted place to reconnect for mentoring, jobs, and events. Public networks are open to anyone. We built a university-scoped network where every member is verified and approved.  
>  
> **[SHOW login as Amara]**  
> This is Amara, a seeded Computer Science alumnus. After approval she uses the member app.  
>  
> **[SHOW Feed]**  
> The feed is split into the department community and her batch community, so conversation stays relevant.  
>  
> **[SHOW Profile]**  
> Her profile carries about information, career timeline, and skills — the professional identity others see when they click her name.  
>  
> **[SHOW Network → Discover + filters]**  
> Discover is the alumni directory with department and batch filters. Connection requests make networking intentional.  
>  
> **[SHOW Search / Jobs / Events quickly]**  
> Members can also search, post jobs and ask for referrals, and run events with RSVPs. Messaging works only between accepted connections.  
>  
> **[SHOW login as cs.admin]**  
> Now the Computer Science department admin. Admin accounts don’t post as students — they govern the department.  
>  
> **[SHOW Approvals / Users / Batches]**  
> They approve new people, manage the user list, create batches, and assign batch moderators. That keeps growth controlled and local to the department.  
>  
> **[SHOW login as admin@diu]**  
> Finally the super admin. They manage departments and department admins only — not individual students. Clear roles, clear responsibility.  
>  
> So the core contribution of this project is a complete alumni loop: register and verify, get approved, build a professional network, and operate it safely through department and batch roles. Thank you — I’m happy to take questions.

---

## Demo safety checklist

- Prefer seeded accounts; avoid creating half-broken users mid-demo.
- If Discover looks empty: you are logged in as an **admin** (admins cannot use member features) — switch to Amara.
- If Amara is stuck on “awaiting approval”: approve her from `cs.admin@diu.edu.bd`.
- If email is configured, mention it; don’t wait for inbox during the 10 minutes.
- Keep each click purposeful; narrate **why**, not every button.

---

## Feature order (poster / slide if needed)

1. Trust gate (verify + approve)  
2. Department & batch feeds  
3. Profiles  
4. Discover / Search / Connect  
5. Messages, Jobs, Events  
6. Department admin ops (users, batches, moderators)  
7. Super admin structure  
8. Safety (reports, suspend, audit, email)  
