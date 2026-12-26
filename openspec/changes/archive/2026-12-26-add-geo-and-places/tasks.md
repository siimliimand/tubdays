## 1. Setup

- [x] 1.1 Add `vitest` (and `zod` if not present) and the minimal shared `vitest.config.ts` if missing
- [x] 1.2 Create `src/lib/geo/types.ts` (Point, BBox, ServiceArea variants, CountyCode, Place, AddressSuggestion, Geocoder, Cache)

## 2. Distance and coverage

- [x] 2.1 `distanceKm()` (haversine) with tests including the Tallinn–Tartu and same-point scenarios
- [x] 2.2 `bboxAround(point, radiusKm)` with a property test (random points within the radius are inside the box)
- [x] 2.3 `pointInGeoJSON()` for Polygon/MultiPolygon with holes
- [x] 2.4 `coverage(point, company)` for radius, county and polygon areas, with several areas; boundary tests

## 3. Places dataset

- [x] 3.1 `slugify()` with the Estonian rules and tests
- [x] 3.2 Verify the ISO 3166-2:EE county codes against the official list
- [x] 3.3 Compile `src/data/places-ee.ts` from an official/open source (counties, towns from docs/02 §2.6, holiday areas), recording source and date
- [x] 3.4 Dataset validation tests: 15 counties, unique slugs, coordinates in Estonia, each town's county exists
- [x] 3.5 `nearestPlace(point, type)` with tests

## 4. Address search

- [x] 4.1 Check the current In-ADS API documentation, terms and rate limits; record findings in design.md
- [x] 4.2 Implement the `InAdsGeocoder` (timeout, Zod parsing, error results, minimum query length)
- [x] 4.3 Implement L-EST97 → WGS84 conversion if needed, with tests against official reference points (not needed: In-ADS returns WGS84)
- [x] 4.4 Cache wrapper (`withCache(geocoder, cache, ttl)`) with normalised keys; tests with an in-memory cache
- [x] 4.5 Tests with recorded fixtures (no live network in CI)

## 5. Finish

- [x] 5.1 `index.ts` exports and module `README.md`
- [x] 5.2 `npm test` and typecheck pass
