## Context

`leaflet` and `react-leaflet` are already installed. The public OSM tile servers don't allow heavy production use, and commercial
tile providers would add an external dependency and cost. Protomaps provides the OSM basemap as a single PMTiles archive that clients
read with HTTP range requests, which works well with R2.

## Goals / Non-Goals

**Goals:** a self-hosted, fast, privacy-friendly Estonia map, and one component reused everywhere.

**Non-Goals:** routing, geocoding (add-geo-and-places), custom cartography beyond choosing a basemap theme, offline use.

## Decisions

1. **Vector tiles via `protomaps-leaflet`** rendering PMTiles in Leaflet. This keeps the existing Leaflet stack. *Alternative:* MapLibre GL, which looks better but is a heavier bundle. Revisit if the visual quality isn't good enough.
2. **Extract with the `pmtiles extract` CLI** from a pinned daily Protomaps build, using a bbox around Estonia (about lng 21.5–28.5, lat 57.3–59.9) and maxzoom ~15. Measure the file size and adjust maxzoom if needed.
3. **Serving:** a route handler reads R2 with `range` options, returns 206/200, sets `Cache-Control: public, max-age=31536000, immutable` (versioned names), plus `ETag`, `Accept-Ranges`. The Cloudflare edge cache stores responses. *Alternative:* a public R2 bucket with a custom domain, which is simpler. Keep it as an option if the Worker route turns out costly; the Worker route gives control over CORS and 404s.
4. **Fonts and glyphs/sprites** (if the theme needs them) are also served from R2 or static assets, so there are no third-party requests.
5. **Component API** is plain props (no data fetching inside), dynamically imported with SSR disabled.
6. **Labels in Estonian** where the basemap supports a language setting; otherwise use the default local names, which in Estonia are Estonian anyway.

## Build source and tooling (checked 2026-12-26)

- **Download:** daily planet builds at `https://build.protomaps.com/<YYYYMMDD>.pmtiles` (about 140 GB; `pmtiles extract` reads only the needed ranges). The list of builds is at `https://build-metadata.protomaps.dev/builds.json`; browse at <https://maps.protomaps.com/builds>. Protomaps keeps about the past week plus the latest build of each patch version, and discourages hotlinking, so we host our own copy. A pinned date therefore stops being downloadable after a while: keep the built file, or move the pin.
- **Licence:** the basemap is an ODbL Produced Work; OpenStreetMap attribution is required. The map shows "© OpenStreetMap contributors" (linked) and Protomaps.
- **CLI:** `pmtiles extract <url> <out> --bbox=min_lon,min_lat,max_lon,max_lat --maxzoom=N` ([go-pmtiles](https://github.com/protomaps/go-pmtiles) v1.31.2, checksum pinned in `scripts/tiles/build.sh`).
- **Build used:** `20261226` (basemap 4.15.2).

## Implementation notes

- **maxzoom 14**, not 15: z13 is 106 MB, z14 185 MB, z15 348 MB, and `wrangler r2 object put` stops at 300 MiB. Deeper zoom levels scale the z14 vectors, which looks fine at street level. The component reads the maximum from the file header, so a different build needs no code change.
- **`pmtiles` is pinned to v3**, the version `protomaps-leaflet` 5.1.0 uses.
- **`protomaps-leaflet` is in maintenance mode** (Protomaps docs recommend MapLibre GL for new projects). Kept as decided above; this adds weight to the MapLibre fallback.
- **Theme:** `light`, labels `name:et`. No font, sprite or icon files are needed: labels use system fonts and markers are HTML.
- **Edge cache:** Worker responses are not cached by Cloudflare on their own and the Cache API rejects 206, so the route stores ranges up to 8 MiB as 200 under a range-specific key.
- **`/tiles/`** answers with Next's trailing-slash redirect (308) to `/tiles`, which is a 404.

## Risks / Trade-offs

- [Large file / R2 operations cost] → Versioned file plus edge caching. Check R2 Class B operation counts after launch.
- [protomaps-leaflet rendering performance on old phones] → Test on a low-end device; MapLibre is the fallback.
- [Attribution forgotten in custom builds] → A component test asserts the attribution text.

## Open Questions

- Basemap theme (light/grey) to match the portal's brand, which isn't decided yet.
