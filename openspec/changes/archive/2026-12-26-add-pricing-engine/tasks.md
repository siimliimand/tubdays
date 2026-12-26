## 1. Setup

- [x] 1.1 Add `vitest` devDependency and the minimal shared `vitest.config.ts` if missing; add `npm test` script if missing
- [x] 1.2 Create `src/lib/pricing/` with `types.ts` (LocalDate, PricingProduct, DeliveryRule, Extra, QuoteRequest, Quote, QuoteError, Money)

## 2. Dates and holidays

- [x] 2.1 Implement `dates.ts` (parse/validate LocalDate, addDays, diffDays, dayOfWeek, eachDay) with tests including DST weekends and leap years
- [x] 2.2 Implement `holidays-ee.ts` (fixed holidays, Easter, Good Friday, Pentecost) with tests for 2026–2030
- [x] 2.3 Implement day classification (holiday > weekend > weekday, configurable weekend days) with tests

## 3. Rental price

- [x] 3.1 Daily price resolution: season rule → class base price → fallbacks; tests for each spec scenario
- [x] 3.2 Extra-day pricing and `holidayOverridesExtraDay`
- [x] 3.3 Packages: exact pattern matching, choosing the cheaper of package and day-by-day, labels
- [x] 3.4 Minimum length (global and date-range) returning `MIN_LENGTH`

## 4. Delivery and extras

- [x] 4.1 Delivery rules: free, fixed, per_km (free km, minimum fee, rounding up whole km), bands (upper bound inclusive), max distance → `OUT_OF_AREA`, round trip
- [x] 4.2 Self pick-up and `PICKUP_NOT_AVAILABLE`
- [x] 4.3 Extras: per_booking, per_day, per_unit × quantity; mandatory always included; `UNKNOWN_EXTRA`

## 5. Quote and display policy

- [x] 5.1 `quote(product, deliveryRule, extras, request)` producing ordered lines, total and applied rule ids; property test that total = sum of lines
- [x] 5.2 `fromPrice(product, extras, now)` with tests
- [x] 5.3 `priceDisplay(company, request, now)` for all priceStatus values, staleness (180 days) and quote errors
- [x] 5.4 Public `index.ts` exports and a short `README.md` in the module explaining the rules with examples
- [x] 5.5 `npm test` and typecheck pass
