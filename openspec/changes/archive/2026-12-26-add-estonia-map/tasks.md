## 1. Tile build

- [x] 1.1 Check the current Protomaps build download location, licence and the `pmtiles` CLI usage; record them in design.md
- [x] 1.2 Write `scripts/tiles/build.sh` (or `.ts`) that extracts the Estonia bbox at the chosen maxzoom and writes a versioned file + `manifest.json`
- [x] 1.3 Add the `npm run tiles:build` script; build once and record the file size (185 MB, 184,888,127 bytes, maxzoom 14)

## 2. Map component

- [x] 2.1 Add `protomaps-leaflet` (and `pmtiles` if needed); create `src/components/map/Map.tsx` as a client-only component with placeholder
- [x] 2.2 Props: markers, customer location, circle/GeoJSON overlay, selected id, `onSelect`; fit bounds with max zoom
- [x] 2.3 Attribution control (OSM + Protomaps), `aria-hidden` and the explanatory text label, no keyboard trap
- [x] 2.4 Self-host any fonts/sprites the theme needs; confirm no third-party requests in the browser network panel
- [x] 2.5 Component tests (attribution present, onSelect called) and a local dev page `/dev/map` (excluded from production)

## 3. Serving from R2 (needs setup-cloudflare-platform)

- [x] 3.1 Upload the tile file to the staging R2 bucket (`FILES` binding) under `tiles/`
- [x] 3.2 Implement the `/tiles/[file]` route: range requests (206), 200 for full requests, 404 for unknown files and for the directory, cache headers, ETag
- [x] 3.3 Workers-pool tests for range, full, and 404 cases
- [x] 3.4 Configure the current tile file name in an environment variable; document how to update tiles in `docs/setup.md`
- [ ] 3.5 Check the map on a low-end phone for performance
