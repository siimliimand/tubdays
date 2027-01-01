# 11. Implementation Changes (OpenSpec)

Development is tracked as OpenSpec changes in `openspec/changes/`. Each change has a proposal, specs, a design and tasks.
Use `/opsx:apply <change>` (Claude Code) or `openspec list` / `openspec show <change>`.

**Status** is as of 2026-12-28, taken from each change's `tasks.md`. "Archived, open: 4.2" means the change was archived
with that task unticked; see [Open tasks in archived changes](#open-tasks-in-archived-changes).

## Wave 1: can run in parallel now

| Change | Status | Phase | Owns (only this change edits these) | Waits for others only in its last tasks |
|--------|--------|-------|--------------------------------------|----------------------------------------|
| `setup-cloudflare-platform` | Archived | 0 → 1a | `wrangler.jsonc`, vite/next config, `src/app/layout.tsx`, `src/app/api/health/`, `src/lib/env.ts`, `src/lib/email/`, `src/lib/i18n/`, npm scripts | — (needs a Cloudflare account) |
| `add-pricing-engine` | Archived | 1a/2 | `src/lib/pricing/**` | — |
| `add-availability-engine` | Archived | 1.5/2 | `src/lib/availability/**` | — |
| `add-geo-and-places` | Archived | 1a | `src/lib/geo/**`, `src/data/places-ee.ts`, `scripts/places/**` | — |
| `add-company-data-model` | Archived, open: 6.1 | 0/1a | `src/lib/db/**`, `migrations/**`, `drizzle.config.ts`, `scripts/import/**`, `docs/data/**` | platform (apply to D1), geo (slug + places seed), pricing (JSON shapes) |
| `add-estonia-map` | Archived, open: 3.5 | 1a | `scripts/tiles/**`, `src/app/tiles/`, `src/components/map/**` | platform (R2 route) |
| `add-seo-foundations` | Archived | 1a | `src/lib/seo/**` | pricing (shared staleness constant) |
| `add-ical-import` | Archived | 1.5 | `src/lib/ical/**` | availability (shared time zone helper) |

### Shared files (expect small merge conflicts)
- `package.json` / `package-lock.json`: each change adds its own dependencies. Resolve by keeping all of them and regenerating the lockfile.
- `vitest.config.ts`: library changes create the **same minimal file** if it's missing; `setup-cloudflare-platform` later turns it into projects.

### Suggested way of working
- One git branch (or worktree) per change, e.g. `change/add-pricing-engine`.
- Merge `setup-cloudflare-platform` early if possible, because it unlocks the final tasks of three other changes.
- **Do first:** task group 1 of `add-company-data-model` (research CSV template), because Phase 0 company research needs it.
- After a change is merged and verified, archive it: `openspec archive <change>`. This moves its specs into `openspec/specs/`.

## Wave 2: can run in parallel

| Change | Status | Phase | Owns (only this change edits these) |
|--------|--------|-------|--------------------------------------|
| `add-directory-pages` | Archived, open: 4.4 | 1a | `src/lib/directory/`, `src/components/{company,layout}/`, the public pages and crawl files in `src/app/`, `next.config.ts` |
| `add-location-search` | Archived, open: 5.2 | 1a | `src/app/otsi/`, `src/app/api/address/`, `src/lib/search/`, `src/components/search/`, `wrangler.jsonc` |
| `add-referral-tracking` | Archived, open: 4.2 | 1a | `src/app/go/`, `src/app/api/companies/`, `src/lib/referral/`, `src/components/contact/` |
| `add-admin-import-ui` | Archived, open: 4.5 | 1a | `src/app/admin/`, `src/lib/admin/`, `src/components/admin/` |

**Contracts first.** Task group 1 of the directory, search and tracking changes adds small stubs with fixed signatures
(see each `design.md`). Commit those to `main` before the rest starts. After that no change waits for another until its
end-to-end checks.

**Shared file:** `src/lib/i18n/et.ts`. Each change inserts keys under its own prefix (`directory.`, `search.`,
`contact.`, `admin.`) and never rewrites the file.

Use one git worktree per change.

## Wave 3: can run in parallel

| Change | Status | Phase | Owns (only this change edits these) |
|--------|--------|-------|--------------------------------------|
| `add-scheduled-backups` | Archived | 1a | `worker/`, `src/lib/backup/`, `scripts/backup/` |
| `add-inquiry-form` | Archived, open: 4.2 | 1b | `src/lib/{inquiry,turnstile}/`, `src/components/{inquiry,turnstile}/`, `src/app/admin/inquiries/` |
| `add-company-claim-and-dashboard` | Archived, open: 5.2 | 1b | `src/lib/account/`, `src/components/account/`, `src/app/{sisene,minu,noua,firmade-tingimused}/`, `src/app/admin/claims/`, `PriceText.tsx` |
| `add-content-pages` | Archived, open: 4.2 | 1b | product type, `/firmadele` and `/juhend` pages, `src/content/`, home page, sitemap, `llms.txt`, `src/components/layout/` |

**Contracts first, one at a time, in this order**, each committed to `main`: task group 1 of backups, then inquiry, then
claim. They hold every shared edit (Worker config, both migrations, company and privacy pages, admin nav). `add-content-pages`
has no such step.

**Shared files after that:** `src/lib/i18n/et.ts` (prefixes `inquiry.`, `account.`, `content.`) and `worker/jobs.ts` (one
line per job). Insert only.

## Wave 4: can run in parallel

| Change | Status | Phase | Owns (only this change edits these) |
|--------|--------|-------|--------------------------------------|
| `add-calendar-link-availability` | Archived, open: 4.3 | 1.5 | `src/lib/calendar/`, `src/components/calendar/`, `src/app/minu/[slug]/kalendrid/`, `src/app/admin/calendars/`, search, `rank.ts`, `/kuidas-jarjestame` |
| `add-company-photos` | Archived, open: 4.2 | 1b | `src/lib/photos/`, `src/components/photos/`, `src/app/minu/[slug]/fotod/`, `src/app/photos/`, `src/lib/account/completeness.ts` |
| `add-company-emails` | Archived, open: 4.3 | 1b | `src/lib/{outreach,email}/`, `src/components/outreach/`, `src/app/admin/outreach/`, `src/app/loobu/` |
| `add-town-page-texts` | Archived, open: 3.2 | 1a | `src/app/admin/places/`, `src/lib/places-admin/` |

**Contracts first, one at a time, in this order**, each committed to `main`: task group 1 of calendar (migration `0003`),
then photos (`0004`), then emails (`0005`), then town texts. They hold every shared edit.

**Shared files after that:** `src/lib/i18n/et.ts` (prefixes `calendar.`, `photo.`, `outreach.`, `places.`) and
`worker/jobs.ts`. Insert only.

Deploying, including migrations: see "Deploying" in `AGENTS.md`.

## Wave 5: can run in parallel

The gaps left in Phases 1 and 1.5. After these, the plan's next block is the Phase 2 booking system.

| Change | Status | Phase | Owns (only this change edits these) |
|--------|--------|-------|--------------------------------------|
| `add-price-estimates` | Archived, open: 4.2 | 1b | `src/lib/estimate/`, `src/components/estimate/`, `src/app/minu/[slug]/hinnad/`, `src/app/api/companies/[slug]/quote/`, `src/lib/directory/{read,price}.ts`, `src/lib/account/{edit,completeness}.ts`, company card and price text |
| `add-company-reminders` | Archived, open: 3.2 | 1b/1.5 | `src/lib/reminders/` |
| `add-operator-summary` | Archived, open: 3.2 | 1a | `src/lib/operator/`, the job runner in `worker/jobs.ts` |
| `add-demand-metrics` | Archived, open: 4.2 | 1.5 | `src/lib/metrics/`, `src/components/metrics/`, `src/app/api/metrics/`, `src/app/admin/metrics/` |

**Contracts first, one at a time, in this order**, each committed to `main`: task group 1 of estimates (migration
`0006`), then reminders (`0007`), then summary (`0008`), then metrics (`0009`).

**Shared files after that:** `src/lib/i18n/et.ts` (prefixes `estimate.`, `reminder.`, `summary.`, `metrics.`) and
`DAILY_JOBS` in `worker/jobs.ts`, where `operator-summary` stays last. Insert only.

## Wave 6: can run in parallel (Phase 2, booking)

| Change | Status | Owns (only this change edits these) |
|--------|--------|--------------------------------------|
| `add-booking-setup` | In progress (11/12) | `src/lib/booking-setup/`, `src/lib/calendar/`, `src/app/minu/[slug]/{broneerimine,kalender,kalendrid}/`, admin pilot switch |
| `add-booking-requests` | In progress (12/13) | `src/lib/booking/`, `src/components/booking/`, `src/app/rendifirma/[slug]/broneeri/`, `src/app/broneering/`, `src/app/minu/[slug]/broneeringud/`, company terms and privacy texts |
| `add-booking-link-and-widget` | Archived, open: 4.2 | `src/app/{broneeri,vidin}/`, `public/widget/`, `src/app/minu/[slug]/jaga/`, `src/proxy.ts` |
| `add-calendar-export` | Archived, open: 4.2 | `src/lib/ical/`, `src/lib/calendar-export/`, `src/app/ical/`, `src/app/minu/[slug]/eksport/` |

**Contracts first, one at a time, in this order**, each committed to `main`: task group 1 of setup (migration `0010`),
then requests (`0011`), then export (`0012`). The link and widget change has no contract and uses the `<BookingFlow>`
stub from requests.

**Shared files after that:** `src/lib/i18n/et.ts` (prefixes `setup.`, `booking.`, `widget.`, `export.`) and
`worker/jobs.ts`. Insert only.

**Not code, start early:** a lawyer's review of the company terms with the data processing agreement, and Google's
verification for calendar scopes before two-way sync (docs/03 §3.8).

## Wave 7: alone

| Change | Status | Owns (only this change edits these) |
|--------|--------|--------------------------------------|
| `add-visual-design` | Proposed (2027-01-01) | The look of every page: `globals.css`, layout, most of `src/components/`, `/otsi`, `/rendifirma`, `/minu`, texts in `et.ts` |

It touches files everywhere, so nothing else should run next to its first task group. Do the open phone checks below after
it, on the new screens.

## Open tasks in archived changes

- `add-admin-import-ui` 4.5: On staging: import a file, edit and hide a company through Access
- `add-booking-link-and-widget` 4.2: On staging, embed the widget on a page of another origin and book from a phone
- `add-calendar-export` 4.2: On staging, subscribe from Google, Apple and Outlook and cause one clash
- `add-calendar-link-availability` 4.3: Migrate staging, set `FEED_KEY`, connect a real Google, Apple and Outlook calendar and check each after an edit
- `add-company-claim-and-dashboard` 5.2: Apply the migration to staging, then claim and edit a test company from a phone
- `add-company-data-model` 6.1: (needs setup-cloudflare-platform) Apply migrations to staging D1; run the import with the real research CSV
- `add-company-emails` 4.3: Migrate staging, send both emails to the test recipient, check the sender passes SPF, DKIM and DMARC and that a reply to the contact address arrives
- `add-company-photos` 4.2: Migrate staging and upload from an iPhone and an Android phone; check the served files have no GPS data
- `add-company-reminders` 3.2: On staging, age a test company's price and check the email arrives once at the test recipient
- `add-content-pages` 4.2: Read every page on staging on a phone
- `add-demand-metrics` 4.2: On staging, search with dates from a phone, click a result and see the counts in the admin
- `add-directory-pages` 4.4: (needs the other three changes merged) Walk through home → place → company on staging on a phone
- `add-estonia-map` 3.5: Check the map on a low-end phone for performance
- `add-inquiry-form` 4.2: Apply the migration to staging, set `EMAIL_TEST_RECIPIENT` and send one inquiry from a phone
- `add-location-search` 5.2: (needs add-directory-pages merged) Check `/otsi` with real directory data in a built Worker, then on staging on a phone
- `add-operator-summary` 3.2: On staging, set the secrets, trigger the daily cron and read the email
- `add-price-estimates` 4.2: On staging, enter rates for a test company and compare an estimate by hand from a phone
- `add-referral-tracking` 4.2: (needs add-directory-pages merged) On staging, click each action on a phone and confirm one event each in D1
- `add-town-page-texts` 3.2: On staging, save a text through Access and see it on the town page
