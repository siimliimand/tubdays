## 1. Setup

- [ ] 1.1 Add `vitest` and the minimal shared `vitest.config.ts` if missing
- [ ] 1.2 Create `src/lib/seo/types.ts` (SeoCompany, SeoPlace, SeoPage, SeoConfig incl. AI crawler list) and `serialize.ts` with tests for escaping

## 2. Structured data

- [ ] 2.1 `companyJsonLd()` with optional-field omission, areaServed (places, GeoCircle), sameAs
- [ ] 2.2 Offers by priceStatus with the staleness rule; tests for all statuses and euro formatting
- [ ] 2.3 `aggregateRating` only with real review data
- [ ] 2.4 `townPageJsonLd()` with BreadcrumbList, ItemList (order kept), FAQPage

## 3. Metadata

- [ ] 3.1 `pageMeta()` for all page kinds with Estonian templates and length limits (word-boundary truncation)
- [ ] 3.2 Canonical URL normalisation and noindex rules; `hreflang` helper (unused for now)

## 4. Crawl files

- [ ] 4.1 `buildSitemaps()` with escaping, lastmod, 50,000-URL split and index
- [ ] 4.2 `buildRobotsTxt()` with disallow list, sitemap and AI crawler groups
- [ ] 4.3 `buildLlmsTxt()` following the llms.txt convention

## 5. Finish

- [ ] 5.1 `index.ts` exports and module `README.md` (including a checklist for the Rich Results Test before launch)
- [ ] 5.2 Reconcile `PRICE_STALE_DAYS` with add-pricing-engine if it's already merged
- [ ] 5.3 `npm test` and typecheck pass
