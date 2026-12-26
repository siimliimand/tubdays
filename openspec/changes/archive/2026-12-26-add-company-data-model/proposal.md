## Why

Phase 1a launches from the company research spreadsheet ([docs/02 §2.2](../../../docs/02-phase1-directory-seo.md#22-finding-all-companies)).
Research (Phase 0) is starting now, so the spreadsheet format should match the database from day one. Otherwise the data must be
cleaned twice. This change defines the D1 schema for the directory and a validated CSV import, so research can follow the template immediately.

## What Changes

- Drizzle schema and SQL migrations for the Phase 1a directory: `company`, `company_source`, `service_area`, `delivery_rule`, `product`, `public_price`, `referral_event`, `outreach`, `place`
- A CSV template for researchers (`docs/data/companies-template.csv`) with documented columns
- A pure CSV parse + validate function producing typed records and a list of row-level errors
- An import script that writes valid records to D1 (local or remote), idempotent by company slug
- A seed step that loads `src/data/places-ee.ts` into the `place` table (once add-geo-and-places is merged)
- Referral event recording rule: no personal data

## Capabilities

### New Capabilities
- `directory-data-model`: tables, fields, constraints and data-status rules for the Phase 1a directory
- `company-import`: CSV template, validation and idempotent import into D1

### Modified Capabilities
<!-- none -->

## Impact

- **Owns:** `src/lib/db/**`, `migrations/**`, `drizzle.config.ts`, `scripts/import/**`, `docs/data/**`
- **Shared touch points:** `package.json` dependencies (`drizzle-orm`, `drizzle-kit`, `zod`, a CSV parser, `vitest`); root `vitest.config.ts` if missing (same minimal content as add-pricing-engine)
- **Dependencies:** schema, migrations and CSV validation have none. Applying migrations to remote D1 needs setup-cloudflare-platform (the `DB` binding and databases); seeding places needs add-geo-and-places. These are the last task groups and can wait
- **Booking tables** (units, bookings, blocks, users) are **not** included; they come with Phase 1b/2 changes
