# Application Journeys

How each kind of user moves through AlumniConnect, from first contact to daily use, and where the three
roles hand work to each other. Everything here describes the app **as built today**.

| Persona | Role in the system | How they get an account |
|---|---|---|
| **Student / alumnus** | `ALUMNI` | Self-registers, verifies email, waits for admin approval |
| **Batch moderator** | `ALUMNI` + a moderator badge | An approved member picked by their department admin to look after **one or more batches** ("51st batch") of their department |
| **Department admin** | `DEPT_ADMIN` | Created by a super admin, scoped to **one department**. Does **all the user-related work** for it, and sets up its batches and moderators |
| **Super admin** | `SUPER_ADMIN` | Bootstrapped from the command line. Runs the **structure** (departments and their admins); never approves or opens individual users |

Both admin roles are **admin-only accounts**: they get the admin dashboard and Account settings, not the member app
(they can't post, comment, message or search as a member). A **department admin can see** everything their own
department's students post and do — read-only (posts, comments, polls, jobs, events, connections), never private
messages. The **super admin sees no user content at all**.

**Batches.** Every department has numbered batches ("51st batch", "65th batch"), created by its department admin.
Each member belongs to one batch of their own department, and each batch has its own private feed. A **batch
moderator** is not a separate account: it is a member with extra powers over their batch (approve classmates, handle
reports in the batch feed, pin announcements). Rejecting and suspending stay with the department admin.

> **Note on "student".** There is no separate student role yet. A current student registers like anyone else
> (the graduation-year list runs up to four years ahead) and is stored as `ALUMNI`. The `STUDENT` role exists
> in the schema but nothing assigns it.

---

## Roles at a glance

A one-page summary of what each actor can do in the current build. The sections below walk through each
journey in detail. ✅ = can, — = cannot.

| Capability | Student / alumnus | Batch moderator | Department admin | Super admin |
|---|:-:|:-:|:-:|:-:|
| **Account** | | | | |
| Register, verify email, reset / change password | ✅ | ✅ | change / reset only | change / reset only |
| Created by | self-registration | department admin picks an approved member | super admin invites by email | command line only |
| **Member app** | | | | |
| Department feed and own batch feed: post, poll, link, like, comment, vote | ✅ | ✅ | — | — |
| Report a post | ✅ | ✅ | — | — |
| Profile, career, skills; open other members' profiles | ✅ | ✅ | own department's members (read-only, with contact details) | — |
| Network, search, messages (with connections), jobs, referrals, events | ✅ | ✅ | — | — |
| Choose own batch (once, if none) | ✅ | ✅ | — | — |
| **Approvals** | | | | |
| Approve new sign-ups | — | own batch only | own department | — |
| Decline (suspends the account) | — | flag to admin instead | ✅ | — |
| **Feed moderation** | | | | |
| Handle reports | — | own batch feed | department feed and all its batch feeds | — |
| Remove posts and comments directly | — | own batch feed | via reports | — |
| Pin an announcement | — | own batch feed | — | — |
| **People** | | | | |
| See member list | — | own batch | own department, with status filters | — |
| Suspend / reactivate members | — | — | ✅ (with a reason) | — |
| Place or move a member in a batch | — | — | ✅ | — |
| Read students' posts, jobs, events and activity | — | — | read-only (never private messages) | — |
| **Structure** | | | | |
| Create, renumber, archive, delete batches | — | — | own department | — |
| Add / remove batch moderators | — | — | own department | — |
| Create, rename, delete departments | — | — | — | ✅ |
| Invite, assign, move, suspend, reset department admins | — | — | — | ✅ (never a department's last active admin) |
| **Oversight** | | | | |
| Activity log | — | — | batch and moderator activity of the department | admin actions (no member names or reasons; no moderator actions) |
| Counts and stats | — | own batch | own department | whole university |

**Who handles what**

| Actor | Looks after |
|---|---|
| Super admin | Departments and department admins |
| Department admin | One department: people, approvals, batches, moderators, reports |
| Batch moderator | Their batch: approve classmates, keep the batch feed clean |
| Student / alumnus | Uses the network |

Key boundaries: admin accounts can't use the member app; the super admin never sees individual users or their
content; a moderator's rights end the moment they are removed, moved to another batch or suspended.

---

## 1. The big picture: who hands what to whom

```mermaid
sequenceDiagram
    autonumber
    participant CLI as Server operator
    participant SA as Super admin
    participant DA as Department admin
    participant BM as Batch moderator
    participant S as Student / alumnus

    CLI->>SA: npm run admin:create-super (one-time)
    SA->>DA: Invites the admin (emailed a set-password link), then picks them as a department's admin
    DA->>DA: Opens the emailed link and chooses their own password
    DA->>DA: Creates the department's batches (51st, 52nd...)
    DA->>BM: Picks approved members as batch moderators (emailed)
    S->>S: Registers under a department and batch, verifies email
    S-->>BM: Appears in their batch's Approvals list
    S-->>DA: ...and in the department's Approvals queue
    BM->>S: Approves a classmate (or flags a doubtful one to the admin)
    DA->>S: Approves or declines, so the student gets full access
    S->>S: Uses feed, network, jobs, events, messages
    DA->>S: Suspends an abusive user, with a recorded reason
    SA-->>DA: Can add more admins, or suspend / reset one, as long as another active admin remains
```

---

## 2. Student / alumnus journey

### 2.1 Getting in

```mermaid
flowchart TD
    A["Opens the site<br/>redirected to Log in"] --> B{"Has an account?"}
    B -- No --> C["Register<br/>name, student ID optional, email,<br/>department from list, graduation year,<br/>batch (optional, from that department), password 8+"]
    C --> D["Verify email<br/>6-digit code, valid 15 min, 5 attempts<br/>resend available"]
    D --> E["Signed in automatically"]
    E --> F{"Approved by a batch moderator<br/>or the department admin?"}
    F -- "Not yet" --> G["Awaiting approval screen<br/>checks every 10 s, or Check again<br/>can choose their batch here"]
    G --> F
    F -- Rejected --> H["Account suspended<br/>cannot log in"]
    F -- Approved --> I["Opens the app: Feed"]
    B -- Yes --> J["Log in"]
    J --> F
    J -- "Forgot password" --> K["Enter email, receive reset token"]
    K --> L["Paste token, choose new password"]
    L --> J
```

What the system does at each gate:

| Step | Rule enforced |
|---|---|
| Register | Department must be one of the university's departments; the batch (optional) must be one of that department's active batches; email must be new |
| Verify | Wrong code 5 times locks the code; expired codes need a resend |
| Pending approval | Server answers `403 PENDING_APPROVAL` to everything except the user's own profile; the user is hidden from Discover, Search and public profiles |
| Login | Unverified, suspended or wrong credentials all fail; login is rate-limited to 5 attempts per 15 minutes per IP and per email |
| Reset password | Token valid 1 hour, single use; all other sessions are signed out |

### 2.2 Daily use (once approved)

```mermaid
flowchart LR
    F["Feed"] --> F1["Switch Department / my batch feed<br/>(choose your batch once if not set)"]
    F --> F2["Post, poll with 2-6 options,<br/>or share a resource link"]
    F --> F3["Like, comment, vote,<br/>report a post"]
    F --> F4["Click any name or avatar<br/>to open that person's profile"]

    P["My Profile"] --> P1["About, edit details"]
    P --> P2["Career timeline"]
    P --> P3["Skills with proficiency"]

    N["Network"] --> N1["Discover alumni"]
    N --> N2["Send request, accept or reject"]
    N --> N3["My connections, Message"]

    S["Search"] --> S1["By name, company, title,<br/>city or skill + department, batch, year"]
    S1 --> N2

    M["Messages"] --> M1["Chat with connections only"]
    J["Jobs"] --> J1["Post a job, view board"]
    J --> J2["Request a referral"]
    E["Events"] --> E1["Create an event"]
    E --> E2["RSVP Going / Interested / Can't go,<br/>see attendees"]
    B["Notification bell"] --> B1["Connection request/accepted,<br/>referral request, comment, message"]
```

Typical session, step by step:

1. **Lands on the Feed** with two tabs: their department and their batch ("51st batch"). Posts, polls and resource links appear here; a moderator's pinned announcement sits at the top of the batch feed. Someone not in a batch yet is asked to choose it (once; after that only the department admin can move them).
2. **Completes the profile.** About details, career entries, skills. Their department cannot be changed by themselves, since it decides which admin reviews them.
3. **Builds a network.** Finds people in Discover or via the top-bar Search, sends requests, and accepts incoming ones. Each action notifies the other person.
4. **Starts a conversation** from a connection's "Message" button. Messaging needs an accepted connection; the other side sees it in the bell and in Messages (screens refresh every 8 to 20 seconds).
5. **Uses opportunities.** Browses the job board and asks the poster for a referral (once per job), or posts a job and reviews referral requests on it. Creates or RSVPs to events.
6. **Reports a post** from its "…" menu if it breaks the rules. It goes to the moderators of that feed (batch moderators for a batch feed) and to the department admin.
7. **Opens other people's profiles.** Any name or avatar (feed, comments, Discover, Search, connections, jobs, events, chat header) opens that member's profile: about, career timeline and skills, read-only. Pending or suspended members are not visible to students.
8. **Manages their account** under Account settings in the avatar menu (change password; this signs them out everywhere), and **logs out** from the same menu, which revokes the session on the server.

### 2.3 Things that can interrupt the journey

| Situation | What the user sees |
|---|---|
| Suspended by an admin mid-session | Next request fails; the app drops the session and shows the login page. Login then refuses |
| Reactivated by an admin | Can log in again and is treated as approved |
| Access token expires (15 min) | Refreshed silently from the cookie; the user notices nothing |
| Refresh cookie replayed | Whole session family is revoked; the user logs in again |

---

## 3. Department admin journey

### 3.1 Onboarding

```mermaid
flowchart TD
    A["Super admin invites them under Administrators<br/>department optional: not assigned yet"] --> B["System emails them an invitation link<br/>(valid 7 days, single use)"]
    B --> C["They open the link and choose<br/>their own password"]
    C --> D["Department admin signs in"]
    A --> A2["Super admin picks them from the drop-down<br/>when creating a department or with + Admin"]
    A2 --> A3["Email: you now manage the department"]
    D --> G["Lands on the admin dashboard<br/>titled with their department<br/>(or a not-assigned-yet screen until then)"]
```

### 3.2 Working in the dashboard

```mermaid
flowchart LR
    D["Admin dashboard<br/>Computer Science department administration"] --> O["Overview tab"]
    D --> U["Users tab"]
    D --> BT["Batches tab"]
    D --> R["Reports tab"]
    D --> C["Content tab"]

    O --> O1["Stats: alumni, active, jobs, events<br/>alumni counts are their department only"]
    O --> O2["Pending approval queue<br/>Approve or Reject"]

    U --> U1["Search name, email, student ID<br/>filter by status"]
    U1 --> U2["Open a user: details,<br/>activity counts, admin history"]
    U2 --> U3["Suspend with a written reason"]
    U2 --> U4["Reactivate"]
    U2 --> U5["Activity: that student's posts, comments,<br/>jobs, events, connections (read-only)"]

    C --> C1["Posts and comments, Jobs, Events<br/>everything the department's students posted<br/>read-only, newest first"]

    BT --> BT1["Add batches by number<br/>edit, archive, delete if empty"]
    BT --> BT2["+ Moderator: pick a member<br/>batch members listed first"]
    BT --> BT3["Moderator activity log"]
    U1 --> U6["Filter by batch, or Not in a batch<br/>place / move a member"]
    R --> R1["Reports from the department feed<br/>and every batch feed: remove or keep"]
```

A normal working loop:

1. **Opens Overview.** Checks the pending queue and approves genuine applicants. An approved student gets access within about 10 seconds.
2. **Rejects** an applicant who doesn't belong. That suspends the account and blocks login.
3. **Opens any applicant's or member's profile** (click a name in the queue or "View full profile" in the Users tab) to see contact details, student ID and account status before deciding.
4. **Looks up a user** in the Users tab, checks their activity, and suspends them with a reason if needed. The suspension takes effect immediately, even for someone already logged in.
5. **Reverses a decision** with Reactivate, which also approves the account.
6. **Sets up batches** in the Batches tab (51, 52, 53...), places members who aren't in one yet (People, filtered by "Not in a batch"), and picks one or more **moderators** per batch from a drop-down of approved members. Moderators are emailed; removing one, moving them to another batch or suspending them ends their powers at once.
7. **Sees what moderators did** in the Batches tab's activity log, and handles anything they **flagged** (it shows on the applicant in Approvals with the moderator's note).
8. **Handles reports** in the Reports tab: every reported post from the department feed and its batch feeds. Remove the post or keep it.
9. **Reads what the department is posting** in the Content tab (posts, comments, polls, jobs, events), or one student's full activity from their row in Users. This is read-only, and private messages are never shown.

### 3.3 What they can and cannot do

| Can | Cannot (server refuses) |
|---|---|
| See and act on users **in their own department** | See or act on another department, even by guessing an id |
| Approve / reject applicants, suspend / reactivate students | Manage other admins, create admins or departments |
| Open any member of their own department, including pending ones, with contact details and status | Open members of other departments (404) |
| See what their department's students post and do, read-only: posts and comments (department and batch feeds), polls, jobs, events, connections (Content tab, and Activity inside each student) | Read anyone's private messages, or see other departments' content |
| Create, renumber, archive and delete (only when empty) their department's batches; choose and remove batch moderators; move members between batches | Touch another department's batches or moderators |
| Handle every report in their department, and read the moderators' activity | |
| See their department's stats | See the Departments or Activity tabs, or the Administrators panel |
| Open Account settings and change their own password | Act as a member: post, comment, react, message, apply (`ADMIN_ONLY`) |

Every approve, reject, suspend and reactivate, and every batch and moderator change, is written to the audit trail with who did it and why.

### 3.4 Things that can interrupt the journey

| Situation | Effect |
|---|---|
| Super admin resets their password | Signed out everywhere; must choose a new password at next login |
| Super admin suspends them | Admin access is cut immediately (only possible while another active admin remains in the department) |
| Their department is renamed | Scope follows the new name automatically |
| Their department is deleted (it must be empty of members) | They are unassigned and suspended; the super admin can reassign and reactivate them |

---

## 4. Batch moderator journey

A batch moderator is an ordinary member who also looks after their batch. Nothing about their own account
changes: same login, same feed. They get a **Moderation** item in the sidebar (and in the avatar menu on
phones), a "Moderator" badge on their profile and in the batch feed, and a pill on the batch feed linking
to the Moderation page.

```mermaid
flowchart TD
    A["Department admin picks them<br/>in Batches, + Moderator"] --> B["Email and notification:<br/>you're now a moderator of the 51st batch"]
    B --> M["Moderation page<br/>their batches with members, waiting, reports"]
    M --> AP["Approvals<br/>classmates who signed up for the batch"]
    AP --> AP1["Approve: they get the approval email"]
    AP --> AP2["Flag to admin with a note<br/>the admin decides; only the admin can decline"]
    M --> RP["Reports<br/>posts reported in the batch feed"]
    RP --> RP1["Remove post, or keep it"]
    M --> MB["Members<br/>the batch's approved members"]
    F["Batch feed"] --> F1["Post menu: Pin to the top / Unpin<br/>Remove post, Remove comment"]
```

1. **Gets told** by email and in the bell when they're made a moderator, and in the bell whenever someone signs up for their batch.
2. **Approves classmates** they recognise from Moderation → Approvals. Anything doubtful is **flagged** to the department admin with a note instead.
3. **Keeps the batch feed tidy**: handles reports, removes posts or comments that break the rules, and pins one announcement (pinning another replaces it).
4. **Checks the members** of their batch.

| Can (only for the batches they moderate) | Cannot |
|---|---|
| Approve people who signed up for their batch | Decline or suspend anyone (that's the department admin) |
| Remove posts and comments in the batch feed; pin one announcement | Touch the department feed or another batch, even the same number in another department |
| Dismiss or act on reports from the batch feed | See other batches' reports, members or applicants |
| See the batch's member list | See private messages, or anything in the admin dashboard |

Their powers are checked on every request: if the department admin removes them, moves them to another batch, or
they are suspended, the next request is refused. The department admin can read everything they did.

---

## 5. Super admin journey

### 5.1 Setup (one time, by whoever runs the server)

```bash
npm run admin:create-super -- --email you@university.edu --name "Your Name"
```

There is deliberately no screen or API for this. Without `SUPER_ADMIN_PASSWORD` set, a strong password is
generated and printed once. The super admin then logs in with the normal form and lands on the admin dashboard
titled "University administration".

### 5.2 Running the university

```mermaid
flowchart TD
    D["Admin dashboard<br/>University administration"] --> O["Overview"]
    D --> DP["Departments"]
    D --> A["Activity"]

    O --> O1["University-wide counts"]
    O --> O4["Administrators panel"]
    O4 --> O5["Invite an admin<br/>department optional, invitation link emailed"]
    O4 --> O6["Send new password link, Suspend, Reactivate,<br/>or re-assign an unassigned admin"]

    DP --> DP1["Add a department<br/>pick its admin from a drop-down"]
    DP --> DP8["+ Admin: assign another<br/>existing admin"]
    DP --> DP7["Flag Admin required<br/>when no active admin"]
    DP --> DP2["Rename<br/>carries members, admin scope<br/>and community with it"]
    DP --> DP3["Delete when it has no members<br/>its admins are unassigned and suspended"]

    A --> A1["Latest 100 admin actions<br/>user work shows only action and actor,<br/>never names or reasons;<br/>batch moderators' actions are not shown"]
```

Recommended order of work for a new university:

1. **Invite your admins** (Administrators panel). Each is emailed a link to set their own password. The department is optional: leave them *not assigned yet*.
2. **Create the departments** students can register under (Departments tab). A department can't exist without an admin, so you **pick its first admin from a drop-down** of your existing admins — no email to type. Registration rejects any department not on the list.
3. **Add more admins** to a department for cover with "+ Admin" on the department (again a drop-down).
4. **Keep every department staffed.** Departments with no active admin are flagged "Admin required": their applicants can't be approved until you assign one.
5. **Manage admins**: reset the password of one who is locked out, or suspend one who misbehaves. The app refuses to suspend or move a department's **last** active admin; add another first.
5. **Watch the Activity tab** for what admins are doing.
6. **Evolve the structure**: rename a department (everyone moves with it), and delete a department once it has no members (its admins are unassigned and suspended).

The super admin does **not** approve people, list users, or open member profiles. That is each department's admins' job.

### 5.3 Boundaries

- Super admin accounts are never created, edited or removed through the web app, only by command line.
- A super admin cannot suspend or reset their own account from the UI.
- Admin accounts do not appear in the alumni directory, search or user list, and they can't use the member app.
- A super admin can't read any user content (posts, jobs, events, activity); only each department's own admins can, for their own department.
- Admins are always created as brand-new accounts; an existing member is never promoted.

---

## 6. Account states at a glance

```mermaid
stateDiagram-v2
    [*] --> Unverified: Registers
    Unverified --> Pending: Verifies email
    Pending --> Active: Batch moderator or admin approves
    Pending --> Suspended: Admin rejects
    Active --> Suspended: Admin suspends
    Suspended --> Active: Admin reactivates
    Active --> Active: Forgot / reset password
```

| State | Can log in | What they get |
|---|---|---|
| Unverified | No | Must verify email first |
| Pending | Yes | Only the "Awaiting approval" screen |
| Active | Yes | Everything for their role (admins: the dashboard and Account settings) |
| Suspended | No (live sessions end immediately) | Nothing |

---

## 7. Gaps in the journeys today

| Gap | Effect on the journey |
|---|---|
| **Email is Gmail-based and in-process** | Sending uses one SMTP account with 3 quick retries and no queue: fine for a pilot, but a production launch should use a university sending domain (SPF/DKIM), and pending unread-message emails are lost if the API restarts |
| **No distinct student role** | Students and alumni are the same account type and see the same screens |
| **Registration is not limited to university email addresses** | Any email address can register; the department is the only validated choice |
| **Users cannot edit or delete their own posts or comments** | Only a batch moderator (batch feed) or the department admin (through a report) can remove them |
| **Batches are numbered only** | A batch is "51st batch" plus an optional graduation year; there are no intake terms (Spring/Fall) or sections |
| **No profile picture upload** | Everyone shows generated initials |
| **Messaging and notifications refresh by polling** | Up to a 20-second delay before the other side sees a new notification |
| **Departments cannot be merged** | Move people out and rename or delete instead |
