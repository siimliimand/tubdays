# 11. Implementation Changes (OpenSpec)

Development is tracked as OpenSpec changes in `openspec/changes/`. Each change has a proposal, specs, a design and tasks.
Use `/opsx:apply <change>` (Claude Code) or `openspec list` / `openspec show <change>`.

## Wave 1: can run in parallel now

| Change | Phase | Owns (only this change edits these) | Waits for others only in its last tasks |
|--------|-------|--------------------------------------|----------------------------------------|
| `setup-cloudflare-platform` | 0 → 1a | `wrangler.jsonc`, vite/next config, `src/app/layout.tsx`, `src/app/api/health/`, `src/lib/env.ts`, `src/lib/email/`, `src/lib/i18n/`, npm scripts | — (needs a Cloudflare account) |
| `add-pricing-engine` | 1a/2 | `src/lib/pricing/**` | — |
| `add-availability-engine` | 1.5/2 | `src/lib/availability/**` | — |
| `add-geo-and-places` | 1a | `src/lib/geo/**`, `src/data/places-ee.ts`, `scripts/places/**` | — |
| `add-company-data-model` | 0/1a | `src/lib/db/**`, `migrations/**`, `drizzle.config.ts`, `scripts/import/**`, `docs/data/**` | platform (apply to D1), geo (slug + places seed), pricing (JSON shapes) |
| `add-estonia-map` | 1a | `scripts/tiles/**`, `src/app/tiles/`, `src/components/map/**` | platform (R2 route) |
| `add-seo-foundations` | 1a | `src/lib/seo/**` | pricing (shared staleness constant) |
| `add-ical-import` | 1.5 | `src/lib/ical/**` | availability (shared time zone helper) |

### Shared files (expect small merge conflicts)
- `package.json` / `package-lock.json`: each change adds its own dependencies. Resolve by keeping all of them and regenerating the lockfile.
- `vitest.config.ts`: library changes create the **same minimal file** if it's missing; `setup-cloudflare-platform` later turns it into projects.

### Suggested way of working
- One git branch (or worktree) per change, e.g. `change/add-pricing-engine`.
- Merge `setup-cloudflare-platform` early if possible, because it unlocks the final tasks of three other changes.
- **Do first:** task group 1 of `add-company-data-model` (research CSV template), because Phase 0 company research needs it.
- After a change is merged and verified, archive it: `openspec archive <change>`. This moves its specs into `openspec/specs/`.

## Wave 2: can run in parallel

| Change | Phase | Owns (only this change edits these) |
|--------|-------|--------------------------------------|
| `add-directory-pages` | 1a | `src/lib/directory/`, `src/components/{company,layout}/`, the public pages and crawl files in `src/app/`, `next.config.ts` |
| `add-location-search` | 1a | `src/app/otsi/`, `src/app/api/address/`, `src/lib/search/`, `src/components/search/`, `wrangler.jsonc` |
| `add-referral-tracking` | 1a | `src/app/go/`, `src/app/api/companies/`, `src/lib/referral/`, `src/components/contact/` |
| `add-admin-import-ui` | 1a | `src/app/admin/`, `src/lib/admin/`, `src/components/admin/` |

**Contracts first.** Task group 1 of the directory, search and tracking changes adds small stubs with fixed signatures
(see each `design.md`). Commit those to `main` before the rest starts. After that no change waits for another until its
end-to-end checks.

**Shared file:** `src/lib/i18n/et.ts`. Each change inserts keys under its own prefix (`directory.`, `search.`,
`contact.`, `admin.`) and never rewrites the file.

Use one git worktree per change.

Then Phase 1b: `add-company-claim-and-dashboard`, `add-inquiry-form`. Then Phase 1.5: `add-calendar-link-availability` (uses `ical` + `availability`).
