## Why

Pages have no pictures, and we may not copy them from companies' sites (docs/02 §2.2, docs/05 §5.6). Claimed companies
should add their own; it is the most visible reason to claim a page (docs/02 §2.7).

## What Changes

- Upload, order and delete photos in the dashboard, confirming the right to use them.
- Photos are resized and stripped of location data, shown on the company page and result cards.
- The admin can remove any photo.

Implements docs/02 §2.7 step 4, docs/04 §4.1 (R2, Cloudflare Images). Roadmap phase 1b.

**Not included:** photos per product, photos of unclaimed companies, social sharing images, ranking effect.

## Capabilities

### New Capabilities
- `company-photos`: upload, processing, display and removal.

### Modified Capabilities

## Impact

- **Owns:** `src/lib/photos/`, `src/components/photos/`, `src/app/minu/[slug]/fotod/`, `src/app/photos/`,
  `src/lib/account/completeness.ts`.
- **Shared, edited in task group 1 only:** `src/lib/db/schema.ts`, `migrations/` (`0004`), `wrangler.jsonc`, types,
  `src/lib/directory/{types,read}.ts`, `CompanyCard.tsx`, the company, dashboard and admin company pages.
- **Shared, insert only:** `src/lib/i18n/et.ts` (`photo.`), `worker/jobs.ts`.
- **Depends on:** `add-calendar-link-availability` task group 1 (shared files, migration order).
- **Cloudflare:** the Images binding and the existing R2 bucket. No new dependencies.
