## Why

Comparing prices is a core feature. Every price on the portal (search results, company pages, widget, API, AI tools) must come
from one correct, tested calculation. The plan also has strict rules on **what** price may be shown for each data status
([docs/02 §2.4](../../../docs/02-phase1-directory-seo.md#24-search-and-comparison)). This is a pure library with no framework or database dependency,
so it can be built now, in parallel with everything else. Roadmap: Phase 1a (display rule, "from" prices) and Phase 2 (exact quotes).

## What Changes

- New framework-free module `src/lib/pricing/` with its own input/output types
- Estonian public holiday calendar (including Easter-based holidays) for day classification
- Price calculation for a date range: weekday/weekend/holiday prices, seasonal overrides, extra-day prices, fixed packages, minimum length
- Delivery fee calculation (free, fixed, per km with free km, distance bands) and self pick-up
- Extras (per booking, per day, per unit; optional or mandatory)
- A quote with an itemised breakdown and total, in integer euro cents
- "From" price calculation, and the **price display rule** that decides what may be shown for a company's data status

## Capabilities

### New Capabilities
- `price-calculation`: quote calculation for a product, date range, delivery distance and extras, including holidays, seasons, packages and minimum length
- `price-display-policy`: which kind of price (none, "from", estimate, exact) is shown for each company data status

### Modified Capabilities
<!-- none -->

## Impact

- **Owns:** `src/lib/pricing/**` (including `holidays-ee.ts` and tests)
- **Shared touch points:** `package.json` devDependency `vitest`; root `vitest.config.ts` if not yet present (minimal identical content; see design)
- **Dependencies:** none. Types are defined locally; database rows are mapped to these types by later page/API code
- **Used by:** search and company pages (Phase 1a/1b), booking flow, widget, API, MCP (Phase 2+)
