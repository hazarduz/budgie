# Changelog

All notable changes to Budgie are documented in this file.

## [1.0.2] - 2026-12-17

- **Fixed page freezing after deleting an entry (or bill/debt/gift/birthday)**: Deleting an item from an edit modal unmounted both the edit modal and its nested confirmation dialog together, which caused the second modal's cleanup to restore `body.style.overflow = "hidden"` and lock the page until refresh. Replaced per-modal overflow restoration with a reference-counted modal stack (`src/lib/modal-stack.ts`), rendered modals via a `document.body` portal, and scoped `Escape`/`Tab` handling to the topmost modal only.

## [1.0.1] - 2026-12-17

- **Fixed Docker container startup (`Cannot find module 'effect'`)**: Installed `prisma@6.19.3` with all of its transitive runtime dependencies (including `effect`, `@prisma/config`, and `@prisma/engines`) into an isolated `/prisma-cli` stage in `Dockerfile`, with a build-time verification check so `prisma migrate deploy` always starts cleanly.
- **Faster multi-arch Docker builds**: Switched GitHub Actions `Build & Release` from QEMU emulation to native `amd64` + `arm64` runners merged into a single GHCR manifest.

## [1.0.0] - 2026-12-17

- **One-click automatic updates & GHCR image**: Added **Settings → Updates** (admin-only) to check GitHub Releases, view release notes, and pull + recreate the Budgie Docker container automatically with health-check verification and automatic rollback when `/var/run/docker.sock` is mounted. Admins also get a quiet dismissible update banner when a newer release is available. Budgie is now published as a multi-arch (`amd64` + `arm64`) image at `ghcr.io/hazarduz/budgie:latest`.
- **Backend security & reliability**: Added DB-backed session revocation (`User.sessionVersion`) so password changes, role changes, and deleted users take effect immediately; login rate limiting; Zod input validation across all mutations; `COOKIE_SECURE` support for HTTP LAN deployments; PostgreSQL `groupBy` month summaries; v4 backups with backwards-compatible v3 restore; and per-month / full-history CSV export (`/api/export/csv`).
- **Frontend UX & features**: Added accessible shared modals and confirm dialogs, user avatar display and mobile drawer in the navbar, instant Dashboard filtering with percentage shares on charts, **Paid** toggles and section subtotals on This Month, **Upcoming** birthday sorting with countdown badges, monthly repayment totals and projected payoff dates on Debts, live OS theme sync, and App Router loading/error/404 pages.
