## Why

Search results, town pages and company service areas need a map ([docs/02 §2.4](../../../docs/02-phase1-directory-seo.md#24-search-and-comparison)).
The plan avoids external map providers by hosting a Protomaps PMTiles file for Estonia on R2 ([docs/04 §4.3](../../../docs/04-technical-architecture.md#43-libraries)).
That means no per-request costs, no third-party tracking, and it stays Cloudflare-only. The map component and the tile build don't depend on
other features, so they can be built in parallel. Roadmap: Phase 1a.

## What Changes

- A script that builds an Estonia PMTiles extract (bounding box covering mainland and islands) from the Protomaps basemap builds
- Upload of the tile file to R2, and a Worker route `/tiles/*` that serves HTTP range requests from R2 with caching
- A reusable client-only React map component (Leaflet + protomaps-leaflet) with: company markers, a customer location marker, a radius/area overlay, and fit-to-bounds
- Correct OpenStreetMap/Protomaps attribution on every map
- Accessibility: the map is optional decoration; the same information is always available as a list

## Capabilities

### New Capabilities
- `map-tiles`: building, hosting and serving the Estonia vector tiles
- `map-component`: the reusable map UI used by search, town and company pages

### Modified Capabilities
<!-- none -->

## Impact

- **Owns:** `scripts/tiles/**`, `src/app/tiles/` (route), `src/components/map/**`
- **Shared touch points:** `package.json` (`protomaps-leaflet`, `pmtiles`); existing `leaflet`/`react-leaflet` dependencies
- **Dependencies:** the component and the tile build script have none. The `/tiles` route needs the `FILES` R2 binding from setup-cloudflare-platform; until then the component can use a local tile file in development
- **Licences:** OpenStreetMap data (ODbL): attribution required
