## Why

Customers need to find which companies deliver to them
([docs/02 §2.4](../../../docs/02-phase1-directory-seo.md#24-search-and-comparison)). This is the portal's main advantage over
searching company sites one by one.

## What Changes

- `/otsi` results page: list and map, filters, sorting, shareable URL, `noindex`
- Location by address autocomplete (In-ADS through our API), browser geolocation or choosing a town
- `GET /api/address` with KV cache and rate limit
- `SearchBox` component for the home page

## Capabilities

### New Capabilities
- `location-search`: the search page, its filters and sorting
- `address-autocomplete`: the server-side address lookup

### Modified Capabilities
<!-- none -->

## Impact

- **Phase:** 1a
- **Owns:** `src/app/otsi/**`, `src/app/api/address/**`, `src/lib/search/**`, `src/components/search/**`, `wrangler.jsonc` and `worker-configuration.d.ts` and `test/workers/wrangler.jsonc` (no other wave 2 change edits them), `test/workers/search*.test.ts`
- **Shared touch points:** `src/lib/i18n/et.ts` (keys prefixed `search.` only)
- **Parallel with:** add-directory-pages, add-referral-tracking, add-admin-import-ui
- **Publishes (task 1.1):** `SearchBox` stub, used by add-directory-pages
- **Consumes:** the [directory contract](../add-directory-pages/design.md#contract) (`getDirectoryCompanies`, `rankCompanies`, `priceFor`, `CompanyCard`)
- **Not included:** date input. docs/02 uses dates only for price display, and no company has date-dependent prices until prices can be confirmed. Add it with that feature
