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
| SRS (requirements document) | ✅ Done — [AlumniConnect_SRS_v1.2.docx](AlumniConnect_SRS_v1.2.docx) |
| Architecture plan (the *design*) | ✅ Done — [AlumniConnect_Architecture_v1.0.md](AlumniConnect_Architecture_v1.0.md) |
| Frontend UI (`apps/web`) | ✅ Built and working — a real React app you can run |
| Backend API (`apps/api`) | ❌ Does not exist yet — only planned |
| Database | ❌ Not connected to anything yet — only planned |
| Git version control | ❌ Not set up yet (see §8) |

**In plain terms:** you can currently click through a fully working alumni-platform
UI in your browser — login, feed, profile, network, admin — but nothing you do in
it is saved anywhere. Refresh the page and it resets. That's expected: it's the
frontend half of the project, built ahead of the backend so the UI could be
designed and demoed first.

---

## 2. The three documents you already have

1. **[AlumniConnect_SRS_v1.2.docx](AlumniConnect_SRS_v1.2.docx)** — the Software
   Requirements Specification. Lists the 19 feature modules (auth, profiles,
   communities, jobs, events, etc.), who uses the system, and what "done" means.
   This is the *what*.

2. **[AlumniConnect_Architecture_v1.0.md](AlumniConnect_Architecture_v1.0.md)** —
   the technical plan for how to build the *whole* system, frontend and backend,
   including the database design, API endpoints, security model, and a phased
   build order. This is the *how*. Skim its table of contents when you're not
   sure where a feature is supposed to live.

3. **This file** — how to actually work with what's been built so far.

---

## 3. Project folder tour

```
AlumniConnect/
├── GUIDE.md                              ← you are here
├── AlumniConnect_SRS_v1.2.docx           ← requirements
├── AlumniConnect_Architecture_v1.0.md    ← full technical plan
├── .claude/
│   └── launch.json                       ← tells the preview tool how to start the dev server
└── apps/
    └── web/                              ← the React frontend (the only code that runs today)
        ├── package.json                  ← dependencies + scripts (npm run dev, build, etc.)
        ├── vite.config.ts                ← dev server config
        ├── tailwind.config.ts            ← design tokens: colors, fonts, breakpoints
        ├── index.html                    ← the single HTML page the app boots into
        └── src/
            ├── main.tsx                  ← entry point — mounts React onto the page
            ├── App.tsx                   ← all the routes (URLs) live here
            ├── index.css                 ← global styles
            ├── types.ts                  ← shared TypeScript types (Profile, Post, Skill, ...)
            ├── stores/
            │   └── useAppStore.ts        ← ALL app state and actions live here (see §5)
            ├── lib/
            │   ├── mockData.ts           ← the fake starter data (posts, people, etc.)
            │   └── cn.ts                 ← tiny helper for combining CSS classes
            ├── components/ui/
            │   └── index.tsx             ← reusable pieces: Button, Card, Input, Avatar, TabBar...
            └── features/                 ← one folder per screen/area of the app
                ├── auth/                 ← Login, Register, Verify screens
                ├── shell/                ← the app frame: TopBar, Sidebar, RightRail
                ├── feed/                 ← the home feed and posts
                ├── profile/              ← profile page and its subtabs
                ├── network/              ← Discover / Requests / Connections
                └── admin/                ← admin dashboard
```

**Rule of thumb for finding things:** if it's a screen, it's under `features/`.
If it's reusable across screens, it's under `components/ui/`. If it's data or
state, it's under `stores/` or `lib/`.

---

## 4. Running the project

### First time only

```bash
cd apps/web
npm install
```

This downloads all the packages listed in `package.json` into a `node_modules`
folder. You only need to redo this when `package.json` changes.

### Every time you want to work on it

```bash
cd apps/web
npm run dev
```

This starts a local dev server (usually at `http://localhost:5173`). Open that
URL in a browser. Any file you save under `src/` reloads instantly in the
browser — no restart needed.

### Other useful commands

```bash
npm run build      # produces an optimized production build in dist/
npm run typecheck   # checks for TypeScript errors without building anything
```

Run `typecheck` often while learning — TypeScript will catch a huge number of
mistakes (wrong prop names, typos, missing fields) before you ever open a
browser.

### Using it inside Claude Code

There's a `.claude/launch.json` file already set up, so you can also just ask
Claude to preview the app and it'll start the dev server for you automatically.

---

## 5. How the app actually works (the important part)

### 5.1 One store, many screens

Almost every beginner's first confusion with React is "where does the data
live, and how do two different screens see the same data?" Here, the answer is
always the same place: **`src/stores/useAppStore.ts`**.

It's built with a library called **Zustand**, which is a much simpler
alternative to Redux. The whole store is one file with two kinds of things:

- **State** — the actual data: `profile`, `posts`, `skills`, `connections`, etc.
- **Actions** — functions that change that data: `addPost`, `toggleLike`,
  `acceptRequest`, `updateProfile`, etc.

Any component can read from it like this:

```tsx
const posts = useAppStore((s) => s.posts);
const addPost = useAppStore((s) => s.addPost);
```

That's it. No "props drilling" through ten components, no context providers to
wire up. When you call `addPost(...)`, the store updates, and **every**
component reading `posts` re-renders automatically.

**Why this matters for you:** if you want to know "what happens when I click
Accept on a connection request," don't go hunting through every component —
open `useAppStore.ts` and search for `acceptRequest`. All the logic for what
changes is right there, in one place, every time.

### 5.2 Where the fake data comes from

`src/lib/mockData.ts` holds the starting data — the seed posts, the six sample
alumni in Discover, the pending verifications, etc. The store imports this file
once, on load, as its initial state. If you want to add a seventh person to the
Discover grid, or change the default profile's name, this is the file to edit —
**not** the components.

### 5.3 Screens and routing

`src/App.tsx` is the map of every URL in the app:

```
/login                → LoginScreen
/register              → RegisterScreen
/verify                → VerifyScreen
/app/feed               → FeedScreen  (inside AppShell)
/app/profile            → ProfileScreen
/app/network             → NetworkScreen
/app/admin                → AdminScreen (admin role only)
```

This uses **React Router**. `<Route path="..." element={<Screen />} />` is the
pattern — read `App.tsx` once and you'll recognize it everywhere.

The `/app/*` routes are nested inside `AppShell`, which is the frame you see on
every logged-in screen (top bar, sidebar, right rail). `AppShell` renders
whichever child screen is active in the middle, via a React Router feature
called `<Outlet />`.

### 5.4 Styling

Every visual style is a **Tailwind CSS** class name directly in the JSX — there
are no separate `.css` files per component. For example:

```tsx
<div className="rounded-[14px] border border-line bg-surface p-4">
```

reads as: 14px rounded corners, a border in the `line` color, background in the
`surface` color, 16px padding. The actual color values (`line`, `surface`,
`primary`, etc.) are all defined once in `tailwind.config.ts` — that's the
single source of truth for the entire visual design (colors, fonts, spacing
breakpoints). If the design needs a new color or the brand blue changes,
change it there, not in fifty separate class names.

---

## 6. Common things you'll want to do

### Add a new field to the profile

1. Add the field to the `Profile` interface in `src/types.ts`.
2. Add a default value in `src/lib/mockData.ts`'s `initialProfile`.
3. Display it wherever makes sense (probably `AboutPanel.tsx` or
   `ProfileHeader.tsx`).

### Add a new action (e.g. "delete a post")

1. Open `src/stores/useAppStore.ts`.
2. Add the function's name to the `AppState` interface (the type at the top).
3. Implement it inside `create<AppState>((set) => ({ ... }))`, following the
   pattern of the actions already there (they all use `set((s) => ({ ... }))`
   to update state immutably).
4. Call it from a component with `useAppStore((s) => s.yourAction)`.

### Add a brand-new screen

1. Create a folder under `src/features/your-feature/`.
2. Build the component.
3. Add a `<Route path="..." element={<YourScreen />} />` in `App.tsx`.
4. If it should appear in navigation, add it to the `items` array in
   `src/features/shell/Sidebar.tsx`.

### Change a color or font

Edit `tailwind.config.ts`. Every screen using that token updates at once.

---

## 7. The database question, in detail

**Short answer: there isn't one yet.** Everything you see is held in memory by
the browser tab and vanishes on refresh.

### What's planned (from the architecture doc)

The architecture plan (§3, §5) specifies:

- **PostgreSQL 16** as the database engine
- **Prisma** as the ORM (the library that lets backend code talk to Postgres
  using JavaScript/TypeScript instead of raw SQL)
- A full entity design already worked out — `users`, `alumni_profiles`,
  `connections`, `communities`, `posts`, `job_posts`, `events`, and about 20
  more tables, all described in §5.2–5.4 of the architecture doc

None of this exists as code yet. It's the next major phase of work: building
`apps/api`, a separate Node.js/Express backend that Prisma connects to
Postgres, with the frontend switched over from `mockData.ts`/Zustand-as-source
to real HTTP requests.

### Why Postgres, and why nothing else

The architecture doc explains the reasoning (worth reading if you're curious):
Postgres alone handles both structured data (profiles, connections) *and*
full-text search (the alumni search feature), which normally would tempt a
project into adding a second system like Elasticsearch. For a project this
size, that second system is pure operational overhead with no real benefit —
so it was deliberately left out.

### What it will look like once it exists

A `.env` file in `apps/api` with something like:

```
DATABASE_URL="postgresql://user:password@localhost:5432/alumniconnect"
```

...and Prisma schema file (`prisma/schema.prisma`) defining every table. Until
that phase starts, there is nothing to configure, connect to, or back up.

### If you want to see the planned schema right now

Open [AlumniConnect_Architecture_v1.0.md](AlumniConnect_Architecture_v1.0.md)
and jump to **§5 (Data Model)** — it has a full entity-relationship diagram and
explains seven specific schema design decisions (like why department and batch
communities share one table instead of two).

---

## 8. Version control (do this soon)

This project is **not currently a git repository** — there's no history, no way
to undo a mistake, and nothing backed up anywhere but this folder. Before you
make many more changes, set it up:

```bash
cd "/Users/ruhul_inonity/ProjectDocs/Ruku/AlumniConnect"
git init
```

Then create a `.gitignore` at the project root (not just inside `apps/web`) so
you never accidentally commit `node_modules`:

```
node_modules
dist
.DS_Store
```

Then:

```bash
git add .
git commit -m "Initial commit: SRS, architecture plan, and working frontend prototype"
```

From here on, commit whenever you finish a small, working piece of work —
"added skill deletion," "fixed profile edit bug" — rather than one giant commit
at the end. Small commits are what let you undo one mistake without losing
everything else.

If you want a remote backup (GitHub), that's a separate step — create a repo on
github.com, then `git remote add origin <url>` and `git push -u origin main`.

---

## 9. What's next (in order)

This follows the phased plan in architecture doc §18, adapted to where things
actually stand:

1. **Set up git** (§8 above) — do this first, it costs nothing and protects
   everything after it.
2. **Keep refining the frontend** against the mock data — add missing screens,
   polish interactions, fix anything that doesn't match the design.
3. **Build `apps/api`** — a Node.js/Express backend, following architecture
   doc §4 (layering: routes → controllers → services → repositories) and §6
   (the endpoint list). Start with just authentication (Module 1) and profile
   (Module 2) — get *one* real screen talking to a *real* database before
   building the rest.
4. **Set up Postgres + Prisma**, using the schema in §5 of the architecture
   doc.
5. **Swap the frontend's data source** — replace `mockData.ts` imports with
   real HTTP calls to your new API, one screen at a time. The Zustand store
   pattern makes this a fairly contained change per screen, not a rewrite.

Don't try to build all 19 SRS modules before doing this swap. Get login →
profile → feed working end-to-end against a real database first — that
proves the whole chain works, and every module after that follows the same
pattern.

---

## 10. Troubleshooting

**`npm run dev` fails with "command not found: node"**
Node isn't installed or isn't on your PATH. Reinstall with
`brew install node` (macOS) and open a new terminal.

**Changes to a file don't show up in the browser**
Check the terminal running `npm run dev` for a red error — if the file has a
syntax error, Vite will refuse to reload and show the error both in the
terminal and as an overlay in the browser itself.

**TypeScript complains about a type it can't find**
Usually means a package needs installing, or `@types/<package>` is missing.
Run `npm run typecheck` for the exact error and file/line.

**"Cannot find module '@/...'"**
The `@` shortcut points to `src/`. Check that the file exists at that path
under `src/`, and that the spelling matches exactly (case-sensitive).

**The page shows a blank white screen**
Open the browser's developer console (F12 or right-click → Inspect →
Console tab) — React will print the actual error there, which is almost
always more useful than the blank page itself.
