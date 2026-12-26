## 1. Contract (do first, commit on its own)

- [x] 1.1 Add `src/components/search/SearchBox.tsx` stub; typecheck passes
- [x] 1.2 Make sure the directory contract stubs (add-directory-pages 1.1) are on your branch

## 2. Address lookup

- [x] 2.1 `GET /api/address` with `withCache` on KV; Workers tests with a fake geocoder
- [x] 2.2 Rate limit binding in `wrangler.jsonc` and test config; test the 429

## 3. Search logic

- [x] 3.1 URL parameter parsing and building (rounding, bounds, unknown values) with tests
- [x] 3.2 Filters and sorting with tests

## 4. UI

- [x] 4.1 `SearchBox`: autocomplete with 500 ms pause, town picker, geolocation; component tests including keyboard use
- [x] 4.2 `/otsi` page: results, filters, sort, empty state, metadata
- [x] 4.3 Map beside the list, toggle on mobile

## 5. Checks

- [x] 5.1 `npm test`, typecheck, lint and build pass
- [ ] 5.2 (needs add-directory-pages merged) Check `/otsi` with real directory data in a built Worker, then on staging on a phone
