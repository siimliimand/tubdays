## Why

"Closest to me" and "who delivers to me" are the first questions customers ask, and town pages are the main SEO asset
([docs/02 §2.4, §2.6](../../../../docs/02-phase1-directory-seo.md#24-search-and-comparison)). This needs distance calculation,
service-area checks, a curated list of Estonian towns and counties, and address search through In-ADS, the only external service in the plan.
All of it can be built as a standalone library now. Roadmap: Phase 1a.

## What Changes

- New module `src/lib/geo/`: haversine distance, bounding boxes, point-in-polygon for GeoJSON
- Service-area check for radius, county list and polygon areas, returning distance and coverage
- Curated dataset `src/data/places-ee.ts`: the 15 counties, county centres and other planned town pages, plus holiday areas, with slugs, coordinates and county codes
- Estonian slug function (õ/ä/ö/ü → o/a/o/u, etc.)
- In-ADS address search client (autocomplete → coordinates in WGS84), including conversion from L-EST97 coordinates if the API returns only those
- Nearest-place lookup (which town page a point belongs to)

## Capabilities

### New Capabilities
- `geo-distance-and-coverage`: distance, bounding box and service-area coverage
- `estonian-places`: the curated town/county/area dataset and slug rules
- `address-search`: In-ADS address autocomplete and geocoding client

### Modified Capabilities
<!-- none -->

## Impact

- **Owns:** `src/lib/geo/**`, `src/data/places-ee.ts`, `scripts/places/` (dataset build/check scripts)
- **Shared touch points:** `package.json` devDependency `vitest`; root `vitest.config.ts` if missing (same minimal content as add-pricing-engine)
- **Dependencies:** none. Caching of In-ADS results in KV is added when the API route is built (after setup-cloudflare-platform); this change exposes a cache interface
- **External service:** In-ADS (Estonian Land Board). Check its terms of use and rate limits; mention it in the privacy policy
