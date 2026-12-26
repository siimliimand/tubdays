## 1. Contract (do first, commit on its own)

- [x] 1.1 Add `src/lib/directory/{types,index}.ts` and `src/components/company/CompanyCard.tsx` as stubs exactly as in design.md; typecheck passes
- [x] 1.2 Make sure the `ContactActions`/`TrackView` and `SearchBox` stubs (task 1.1 of the tracking and search changes) are on your branch

## 2. Data

- [x] 2.1 Prove a `"use cache"` read of D1 with `cacheTag` in a built Worker (`wrangler dev`), including that nothing is prerendered from an empty database; record the result in design.md
- [x] 2.2 `getDirectoryCompanies` / `getDirectoryCompany` with row mapping; Workers tests including hidden and removed
- [x] 2.3 `priceFor` with tests (stale, product type, `none`)
- [x] 2.4 `rankCompanies` with tests for every ranking scenario
- [x] 2.5 A clearly fake local seed for development, never applied to staging or production

## 3. Pages

- [x] 3.1 `CompanyCard`, header and footer, with component tests
- [x] 3.2 Company page with map, metadata, JSON-LD, `ContactActions` and `TrackView`
- [x] 3.3 Place pages with redirects, empty state and `noindex` rule
- [x] 3.4 Home page with `SearchBox` and place links
- [x] 3.5 Price guide
- [x] 3.6 Ranking, terms and privacy drafts; mark them for review

## 4. Crawl files and checks

- [x] 4.1 Sitemap, robots and llms routes with Workers tests
- [x] 4.2 Built-Worker check: no phone or email in any HTML; pages return the right status codes
- [x] 4.3 `npm test`, typecheck, lint and build pass
- [ ] 4.4 (needs the other three changes merged) Walk through home → place → company on staging on a phone
