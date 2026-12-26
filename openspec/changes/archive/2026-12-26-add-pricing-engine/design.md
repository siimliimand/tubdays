## Context

Hot tub rental prices vary by day type, season, length, packages, delivery distance and extras ([docs/03 §3.4](../../../docs/03-phase2-booking-system.md#34-core-concepts)).
The same engine is used for "from" prices on unclaimed pages, estimates for claimed companies, and exact booking quotes.
It must run in Workers and in tests without any framework.

## Goals / Non-Goals

**Goals:** pure, deterministic functions; complete test coverage of the rules; result types that make errors explicit.

**Non-Goals:** distance calculation (callers pass km; see add-geo-and-places), availability (add-availability-engine),
VAT breakdowns, currencies other than EUR, discounts/gift cards (future), persistence.

## Decisions

1. **Local types, not DB types.** `PricingProduct`, `DeliveryRule`, `Extra`, `QuoteRequest`, `Quote`, `QuoteError` live in `src/lib/pricing/types.ts`. Later code maps D1 rows to them, so this change doesn't need to wait for the data model.
2. **Calendar dates as `YYYY-MM-DD` strings** (a `LocalDate` branded type) plus tiny date helpers (`addDays`, `dayOfWeek`, `diffDays`) based on UTC arithmetic of the date only. This avoids time zones and DST in pricing entirely. Times of day belong to availability, not pricing.
3. **Holidays:** `holidays-ee.ts` computes fixed dates plus Easter (anonymous Gregorian algorithm) → Good Friday, Easter Sunday, Pentecost (Easter + 49). Cached per year.
4. **Result type:** `{ ok: true, quote } | { ok: false, error: { code, ...details } }`. No exceptions for business errors.
5. **Packages vs day-by-day:** calculate both and choose the cheaper one. Labels make clear which was used. This is fair to customers and simple to explain.
6. **Label keys, not text:** lines carry `labelKey` + params (e.g. `pricing.line.weekendDay`), translated by the UI.
7. **No dependencies** beyond Vitest for tests.
8. **Shared Vitest config:** if `vitest.config.ts` doesn't exist yet, create exactly:
   ```ts
   import { defineConfig } from 'vitest/config';
   export default defineConfig({ test: { include: ['src/**/*.test.ts'] } });
   ```
   Several parallel changes may add this same file; merge conflicts are then trivial. setup-cloudflare-platform later turns it into projects.

## Risks / Trade-offs

- [Real company pricing doesn't fit the model] → Phase 0 interviews collect real price lists. Add rule kinds as needed; the result lists applied rule ids, which helps debugging.
- [Holiday list changes by law] → One module with tests per year; easy to update.
- [Package matching too strict] → Packages match exact patterns only in v1; flexible packages are an open question.

## Open Questions

- Do companies price "24 hours from delivery" differently from calendar days? (Interviews.) The model treats both as calendar days for now.
- Should 31 Dec (New Year's Eve, not a public holiday) be configurable as a special date? It can already be handled with a 1-day season rule.
