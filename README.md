# Budgie 🦜

Budgie is a self-hosted personal budget tracker — a home for the monthly
budget spreadsheet, rebuilt as a small web app. It keeps a running month
(Start With → Monthly Debits → Total Left → Planned Spend → Total Remain),
a full history you can browse by year and month, a dashboard of trends over
time, a category and account system for tagging where money goes, a debts
tracker, and a year-round Christmas gift tracker with its own budget.

The app's source lives in this GitHub repository — clone it, run it on
your own machine or server, and push/pull as you would any other codebase.
Your budget data itself lives in your own **PostgreSQL** database, not in
git, so it never has to touch GitHub.

![This Month](docs/screenshots/this-month-new.png)

## Features

- **This Month** — your current month's budget: an editable starting
  balance, a list of monthly debits, a list of planned spend, and running
  totals after each, styled after the original spreadsheet's colour-coded
  bars. Entries tagged with an account roll up into a "Transfer To"
  sidebar, so you know at a glance how much needs to move where.
- **Master** — a single place for your Start With amount and your
  recurring monthly debits (Rent, Council Tax, the phone contract, …).
  Creating a new month pulls both from whatever's set here, so you're not
  retyping the same starting balance and bills every month. A change here
  only affects months created *after* you make it — already-created
  months keep their own amounts, editable as usual, so old months stay
  accurate for the dashboard's trends. Pause a bill instead of deleting it
  to leave it out of new months without losing it. Made a mess of a
  month, or want it to match Master exactly again? "Clear and refresh" on
  the month wipes every entry in it and resets Start With and Monthly
  Debits from Master — it's behind a type-to-confirm prompt since it
  can't be undone.
- **Reorder** — Monthly Debits, Planned Spend, and the Master list can
  all be dragged into whatever order suits you: hit "Reorder" and
  drag by the handle, or "Done" to lock it back in.
- **Dashboard** — trends across your months: a line chart of Start With /
  Outgoings / Remaining over time, and bar charts of spend by category
  and by account, all filterable by year, month, category, and account.

  ![Dashboard](docs/screenshots/dashboard.png)

- **History** — every month you've tracked, browsable by year via a
  calendar-style grid, plus a flat table for scanning totals at a glance.

  ![History](docs/screenshots/history.png)

- **Categories** — editable tags (Bills, Groceries, Luxury, Purchase, …)
  you can add, rename, recolour, or remove from Settings → Categories.
  Each entry can also carry free-text notes.
- **Accounts** — editable tags (e.g. "Home", "My Bills", "Extra Spends")
  from Settings → Accounts, for grouping entries by where the money
  actually needs to go. Tag entries with one to see running totals per
  account in the sidebar on the monthly page — handy for knowing how much
  to transfer where.
- **Icons** — entries and debts automatically get a little icon next to
  their name based on what they're called — a house for "Rent", a water
  drop for "Water", a phone for "O2" or "EE", recognisable brand marks
  for things like "Capital One" or "Netflix" where possible, and a
  sensible fallback otherwise. No configuration needed; can be turned
  off from Settings → Preferences if you'd rather keep things plain
  (on by default).
- **Debts** — a log for things you owe (phone contracts, credit cards,
  store cards like Argos Pay, …) and things owed to you (money from
  friends or family), each with an optional category, monthly payment,
  and end date, and a checkbox to mark it settled.

  ![Debts](docs/screenshots/debts.png)

- **Christmas** — a standalone tracker for gifts bought throughout the
  year, with an editable budget (defaults to £250) and running "spent" /
  "remaining" totals.

  ![Christmas](docs/screenshots/christmas.png)

- **Birthdays** — a list of people and their date of birth, with their
  current age worked out for you automatically (and a callout if it's
  their birthday today). Tag each person with a relationship (Mother,
  Friend, …, with common ones suggested as you type, or your own) and
  sort the list by name, date of birth, or age, ascending or descending.
- **Logins** — everything above is private per person. Log in to see
  only your own months, categories, and Christmas list; nobody else's data
  is visible to you. The first login anyone creates becomes an
  **admin**, who can add, remove, or reset the password of further
  logins from Settings → Users; logins added afterwards are
  **standard** by default.
- **Profile** — click your username in the top bar to set a profile
  picture (cropped and resized right in the browser before it's saved)
  and change your own password.
- **Backup & restore** — the admin can download a single JSON file with
  everything in Budgie (every user's months, Master bills, categories,
  accounts, debts, birthdays, and Christmas lists) from Settings →
  Backup, and restore it again later
  — on the same install or a fresh one. Restoring is also offered right on
  the "Create the first account" screen, so recovering after losing the
  database entirely doesn't require an account to already exist.
- **One-click updates** — **Settings → Updates** (admin-only) checks
  GitHub Releases for newer versions and shows a quiet dismissible notice
  when an update is ready. When running the published Docker image
  (`ghcr.io/hazarduz/budgie:latest`) with `/var/run/docker.sock` mounted
  (included in `docker-compose.yml`), clicking **Update now** pulls the
  new image, recreates the container while preserving your database and
  settings, verifies the `/api/health` check, and rolls back automatically
  if startup fails. Without the socket mounted, it shows the release notes
  and how to update manually with `docker compose pull && docker compose up -d`.

## Tech stack

- [Next.js](https://nextjs.org) (App Router) + TypeScript
- Tailwind CSS
- [Prisma](https://www.prisma.io) + PostgreSQL
- [Recharts](https://recharts.org) for the dashboard
- [dnd kit](https://dndkit.com) for drag-to-reorder lists

## Getting started

There are two ways to run Budgie: the whole thing via Docker Compose
(app + database, one command), or the app locally with `npm run dev`
against a database of your choice. Either way, start by creating your
`.env`:

```bash
cp .env.example .env
```

Then set `SESSION_SECRET`, generated with `openssl rand -base64 32`.
This signs login sessions; without a real value the app falls back to an
insecure built-in secret (fine for poking around locally, not for
anything reachable beyond your own machine).

### Option A: Docker Compose (app + database)

```bash
docker compose up -d --build
```

This builds and starts two containers:

- `budgie-db-1` — Postgres, exposed on `localhost:5343`
- `budgie-app-1` — the Next.js app, exposed on `localhost:3010`

The app container runs migrations automatically on startup. Open
[http://localhost:3010](http://localhost:3010) — since the database is
empty, you'll land on a "Create the first account" screen instead of a
login form. Whatever username and password you choose there becomes the
**admin** account, so claim it before anyone else can reach the app on
your network.

### Option B: Local dev server

Start just the database via Docker Compose:

```bash
docker compose up -d db
```

This starts Postgres on `localhost:5343` with database `budgie`, user
`budgie`, password `budgie` — matching `.env.example`. Already have your
own PostgreSQL server? Just point `DATABASE_URL` at it instead.

Then set up and run the app:

```bash
npm install
npm run db:migrate   # creates tables
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) — the first account
you create there becomes the admin.

## Useful scripts

| Command              | What it does                                   |
| --------------------- | ----------------------------------------------- |
| `npm run dev`          | Start the dev server                            |
| `npm run build`        | Production build                                |
| `npm run start`        | Run the production build                        |
| `npm run lint`         | Run ESLint                                      |
| `npm run typecheck`    | Run Next.js typegen and TypeScript check        |
| `npm test`             | Run Vitest unit tests                           |
| `npm run db:migrate`   | Create/update tables from `prisma/schema.prisma`|
| `npm run db:deploy`    | Apply migrations (for production deploys)       |
| `npm run db:studio`    | Browse/edit your data in Prisma Studio          |

## Deploying

`docker compose up -d --build` (Option A above) is the easiest way to run
Budgie on a home server or small VPS — it builds the app image and starts
both containers. Prefer to run it without Docker? Build the app
(`npm run build`) and run it (`npm run start`) on any machine with
Node.js and network access to your PostgreSQL database instead.

Every account's data is private, but there's still just the one app
instance — if you expose it beyond your local network, put it behind
HTTPS (a reverse proxy like Caddy or Nginx is the easiest way) so login
credentials and session cookies aren't sent in the clear, and make sure
`SESSION_SECRET` is a real generated value, not the built-in fallback.
Claim the first (admin) account locally before exposing the app more
widely — anyone who reaches the "Create the first account" screen before
you do becomes the admin instead.

Forking this for your own family or household? There's nothing to
rename — deploy it fresh, and whoever sets it up first just creates their
own admin account on first run.

One external call worth knowing about: for a handful of recognised
brand names (banks, phone networks, streaming services), the automatic
entry icons fetch that brand's favicon from Google's public favicon
service in the browser — no personal or financial data leaves your
instance, just the brand's own name. Every other entry gets a plain
emoji with no network request, and if the favicon fails to load for any
reason (offline, blocked), it falls back to an emoji automatically.

Back up regularly (Settings → Backup) and store the file somewhere safe —
it's the fastest way to move Budgie to a new server or recover from a
lost database, but it does contain every user's login (as a bcrypt hash)
and financial data, so treat it like a database dump, not something to
casually email around.

---

_Screenshots above are from a demo account with made-up data — not a
real budget._
