## 1. Research template first (unblocks Phase 0 research)

- [ ] 1.1 Write `docs/data/README.md` describing all columns, allowed values and formats
- [ ] 1.2 Create `docs/data/companies-template.csv` with the header and one row clearly marked as a fictional example

## 2. Schema

- [ ] 2.1 Add `drizzle-orm`, `drizzle-kit`, `zod`; create `drizzle.config.ts` (sqlite dialect, output `migrations/`)
- [ ] 2.2 Define tables in `src/lib/db/schema.ts`: company, company_source, service_area, delivery_rule, product, public_price, referral_event, outreach, place, with CHECK constraints and indexes
- [ ] 2.3 Zod schemas for enums and JSON parameter shapes (`src/lib/db/validation.ts`)
- [ ] 2.4 Generate the first migration; review the SQL by hand
- [ ] 2.5 Schema tests: referral_event has only the allowed columns; required indexes exist in the migration

## 3. CSV validation

- [ ] 3.1 Add `vitest` and the minimal shared `vitest.config.ts` if missing; add a CSV parser
- [ ] 3.2 Implement `parseCompaniesCsv()` with forgiving number/price/coordinate parsing and row-level errors
- [ ] 3.3 Slug generation with collision suffixes (local copy of the Estonian slug rules until add-geo-and-places merges)
- [ ] 3.4 Tests for every spec scenario, including the template file itself

## 4. Data access helpers

- [ ] 4.1 Query helpers: public companies (excluding hidden/removed), companies in a bounding box, "next to contact" (excluding doNotContact)
- [ ] 4.2 `recordReferralEvent()` helper that accepts only the allowed fields

## 5. Import script

- [ ] 5.1 `scripts/import/companies.ts` with `--env local|staging|production` and `--dry-run`
- [ ] 5.2 Upsert by slug; never overwrite fields of companies with `dataSource = company`; report output
- [ ] 5.3 Test the import twice against local D1 to confirm the result is the same both times

## 6. After other changes merge

- [ ] 6.1 (needs setup-cloudflare-platform) Apply migrations to staging D1; run the import with the real research CSV
- [ ] 6.2 (needs add-geo-and-places) Replace the local slug function with `src/lib/geo` slugify; add the places seed (upsert by slug)
- [ ] 6.3 (needs add-pricing-engine) Reconcile `delivery_rule` JSON shapes with pricing types
