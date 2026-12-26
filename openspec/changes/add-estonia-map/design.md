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

## Risks / Trade-offs

- [Large file / R2 operations cost] → Versioned file plus edge caching. Check R2 Class B operation counts after launch.
- [protomaps-leaflet rendering performance on old phones] → Test on a low-end device; MapLibre is the fallback.
- [Attribution forgotten in custom builds] → A component test asserts the attribution text.

## Open Questions

- Basemap theme (light/grey) to match the portal's brand, which isn't decided yet.
