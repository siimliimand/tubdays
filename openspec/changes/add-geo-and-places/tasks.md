## 1. Setup

- [ ] 1.1 Add `vitest` (and `zod` if not present) and the minimal shared `vitest.config.ts` if missing
- [ ] 1.2 Create `src/lib/geo/types.ts` (Point, BBox, ServiceArea variants, CountyCode, Place, AddressSuggestion, Geocoder, Cache)

## 2. Distance and coverage

- [ ] 2.1 `distanceKm()` (haversine) with tests including the Tallinn–Tartu and same-point scenarios
- [ ] 2.2 `bboxAround(point, radiusKm)` with a property test (random points within the radius are inside the box)
- [ ] 2.3 `pointInGeoJSON()` for Polygon/MultiPolygon with holes
- [ ] 2.4 `coverage(point, company)` for radius, county and polygon areas, with several areas; boundary tests

## 3. Places dataset

- [ ] 3.1 `slugify()` with the Estonian rules and tests
- [ ] 3.2 Verify the ISO 3166-2:EE county codes against the official list
- [ ] 3.3 Compile `src/data/places-ee.ts` from an official/open source (counties, towns from docs/02 §2.6, holiday areas), recording source and date
- [ ] 3.4 Dataset validation tests: 15 counties, unique slugs, coordinates in Estonia, each town's county exists
- [ ] 3.5 `nearestPlace(point, type)` with tests

## 4. Address search

- [ ] 4.1 Check the current In-ADS API documentation, terms and rate limits; record findings in design.md
- [ ] 4.2 Implement the `InAdsGeocoder` (timeout, Zod parsing, error results, minimum query length)
- [ ] 4.3 Implement L-EST97 → WGS84 conversion if needed, with tests against official reference points
- [ ] 4.4 Cache wrapper (`withCache(geocoder, cache, ttl)`) with normalised keys; tests with an in-memory cache
- [ ] 4.5 Tests with recorded fixtures (no live network in CI)

## 5. Finish

- [ ] 5.1 `index.ts` exports and module `README.md`
- [ ] 5.2 `npm test` and typecheck pass
