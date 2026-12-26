# map-tiles Specification

## Purpose
Build the self-hosted Estonia vector tiles and serve them from R2 with range requests. Implemented in `scripts/tiles/`, `src/app/tiles/` and `src/lib/tiles/`.
## Requirements
### Requirement: Reproducible Estonia tile build
A script SHALL produce a single PMTiles file covering Estonia (including Saaremaa, Hiiumaa and the border areas) from a pinned Protomaps basemap build, up to a configured maximum zoom. It SHALL record the source build date in the output file name and in a manifest.

#### Scenario: Build
- **WHEN** a developer runs `npm run tiles:build`
- **THEN** a file like `estonia-<builddate>.pmtiles` and a `manifest.json` (source, date, bbox, maxzoom, size) are created

### Requirement: Served from R2 with range requests
The route `GET /tiles/<file>.pmtiles` SHALL serve the file from R2, supporting HTTP `Range` requests (206 Partial Content), `ETag`, and long-lived cache headers, because file names are versioned.

#### Scenario: Range request
- **WHEN** a client requests bytes 0–16383 of the tile file
- **THEN** the response is 206 with exactly those bytes and a correct `Content-Range` header

#### Scenario: Unknown file
- **WHEN** a client requests a file that doesn't exist
- **THEN** the response is 404

#### Scenario: No directory listing
- **WHEN** a client requests `/tiles/`
- **THEN** the response is 404 and no list of files is exposed

### Requirement: Current tile file configured
The app SHALL read the current tile file name from configuration, so a new tile build can be deployed by uploading the file and changing one value.

#### Scenario: Switching tile builds
- **WHEN** the configured file name is changed to a newer build
- **THEN** maps use the new file without code changes

