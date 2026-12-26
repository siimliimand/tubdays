## 1. Contract (do first, commit on its own)

- [x] 1.1 Schema and migration `0006` (`product_rate`, `extra`)
- [x] 1.2 Stubs: `estimatesFor(companies, query, now)` returning an empty map, used by `/otsi`; `CompanyCard` prop
      `estimate?`; `<PriceEstimator slug>` on the company page; `<RatesLink slug>` on the dashboard

## 2. Rules

- [x] 2.1 Pure functions in `src/lib/estimate/`: inclusive days to engine range, delivery or pick-up eligibility,
      cheapest product; with tests for coverage, unknown fee, minimum length, 180/181 days and DST dates
- [x] 2.2 Rate and extra parsing and saving, price status changes, "still correct" and "remove prices", with tests

## 3. Pages

- [x] 3.1 `/minu/[slug]/hinnad` with access tests
- [x] 3.2 Rate-based "from" prices in `readCompanies` and `priceFor`, completeness and cache expiry
- [x] 3.3 Estimates on result cards and the prefilled link
- [x] 3.4 Quote route and calculator, with Workers tests for bad input
- [x] 3.5 Say on `/kuidas-jarjestame` what the price sort compares

## 4. Checks

- [x] 4.1 `npm test`, typecheck, lint and build pass
- [ ] 4.2 On staging, enter rates for a test company and compare an estimate by hand from a phone
