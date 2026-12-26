## Context

D1 is SQLite. Drizzle has first-class D1 support and generates SQL migrations that `wrangler d1 migrations apply` can run
([docs/04](../../../docs/04-technical-architecture.md)). The full data model sketch is in docs/04 §4.5; this change implements only the Phase 1a part.

## Goals / Non-Goals

**Goals:** a schema for the directory, a research template that matches it, and a safe, repeatable import.

**Non-Goals:** users/auth, claims, inquiries (1b); units, bookings, blocks, calendar feeds (1.5/2); admin UI; page rendering.

## Decisions

1. **Drizzle ORM + drizzle-kit** (`dialect: 'sqlite'`, `driver: 'd1-http'` only for remote tooling) generating into `migrations/`. Migrations are applied with `wrangler d1 migrations apply DB --env <env>`. *Alternative:* Prisma, which is heavier in Workers.
2. **IDs:** text IDs (`crypto.randomUUID()` v4) for portability; slugs are the public keys.
3. **Enums** as `text` columns with CHECK constraints, plus Zod enums shared with validation.
4. **Money** as integer cents; times as ISO-8601 UTC text (`createdAt`) or epoch ms where range comparisons matter later (bookings).
5. **JSON parameters** (`delivery_rule.params`, `service_area.countyCodes`, `polygon`) stored as text and validated with Zod at the boundary. Shapes follow `src/lib/pricing` and `src/lib/geo` types. Until those changes merge, keep local Zod schemas with the same shape and reconcile after merging.
6. **CSV parsing** with a small, dependency-light parser that works in Node (the script) and Workers (future admin upload), e.g. `papaparse`. Validation is pure (`src/lib/db/import/parse.ts`) and tested without a database.
7. **Import script** (`scripts/import/companies.ts`, run with `tsx`) writes through `wrangler d1 execute` for remote databases or the local D1 emulator. Upsert by slug, in batches.
8. **Slug function:** use the one from add-geo-and-places once merged; until then a local copy with the same rules and tests, replaced afterwards (task 6.2).
9. Same shared minimal `vitest.config.ts` rule as add-pricing-engine.

## Risks / Trade-offs

- [Schema guesses before interviews] → Phase 1a fields are basic facts; the booking tables come later, after interviews.
- [Duplicate slug function during parallel work] → Explicit reconcile task after add-geo-and-places merges.
- [Researchers enter inconsistent formats] → Forgiving parsers (comma decimals, "€", spaces) + clear row errors.

## Migration Plan

First migration creates all tables. Apply to local, then staging, then production. Rollback for a new schema = drop and recreate (there's no production data yet).

## Open Questions

- Should the research spreadsheet live in Google Sheets and be exported as CSV, or be edited as CSV directly? (Either works with the importer.)
