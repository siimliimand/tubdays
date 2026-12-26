# price-calculation Specification

## Purpose
Calculate what a rental costs: day classes and Estonian holidays, seasons, extra days, packages, minimum length, delivery, extras and the "from" price. Implemented as pure functions in `src/lib/pricing/`.
## Requirements
### Requirement: Money as integer cents
All amounts SHALL be integers in euro cents. Prices entered by companies are treated as VAT-inclusive final prices. The engine SHALL never use floating-point amounts in results.

#### Scenario: Per-km fee rounding
- **WHEN** the delivery rate is 85 cents/km and the chargeable distance is 12.4 km
- **THEN** the fee is computed on whole kilometres rounded up (13 km) = 1105 cents

### Requirement: Rental days
A rental from local date `start` to local date `end` (exclusive) SHALL cover `end - start` calendar days, with a minimum of 1. Dates are calendar dates in `Europe/Tallinn` and are not affected by daylight saving changes.

#### Scenario: One-day rental
- **WHEN** start is 2027-06-12 and end is 2027-06-13
- **THEN** the rental has 1 day: 2027-06-12

#### Scenario: Across DST change
- **WHEN** start is 2027-03-27 and end is 2027-03-29 (DST starts on 2027-03-28)
- **THEN** the rental has 2 days

#### Scenario: Invalid range
- **WHEN** end is the same as or before start
- **THEN** the engine returns an `INVALID_RANGE` error and no quote

### Requirement: Day classification
Each rental day SHALL be classified as `holiday`, `weekend` or `weekday` (in that priority order). Weekend days are configurable per product, defaulting to Friday, Saturday and Sunday. Holidays come from the Estonian public holiday calendar: 1 Jan, 24 Feb, Good Friday, Easter Sunday, 1 May, Pentecost Sunday, 23 Jun, 24 Jun, 20 Aug, 24 Dec, 25 Dec, 26 Dec.

#### Scenario: Jaanipäev
- **WHEN** a rental day is 2027-06-24
- **THEN** it is classified as `holiday`, even if it is also a weekend day

#### Scenario: Easter calculated
- **WHEN** the year is 2027
- **THEN** Good Friday is 2027-03-26 and Easter Sunday is 2027-03-28

### Requirement: Daily price rules
For each rental day, the engine SHALL use the most specific matching price: a seasonal rule for that day's class covering the date, otherwise the base price for that day's class (`holiday` falls back to `weekend`, `weekend` falls back to `weekday`). If the product defines an `extraDay` price, the first rental day uses the normal price and each following day uses the `extraDay` price, unless that day is a holiday and `holidayOverridesExtraDay` is set.

#### Scenario: Weekend fallback
- **WHEN** a product has only a weekday price of 9000 and the rental day is a Saturday
- **THEN** that day costs 9000

#### Scenario: Extra days
- **WHEN** weekday price is 10000, extraDay price is 5000, and the rental is Monday–Wednesday (3 days)
- **THEN** the rental price is 10000 + 5000 + 5000 = 20000

#### Scenario: Seasonal price
- **WHEN** a season rule sets the weekend price to 15000 from 1 Dec to 6 Jan and a rental day is Saturday 18 Dec
- **THEN** that day costs 15000

### Requirement: Fixed packages
A product MAY define packages (e.g. "Weekend Fri–Sun" = fixed price). If the rental's dates exactly match a package's pattern, the engine SHALL offer the package price. When both apply, it SHALL use the cheaper of the package price and the day-by-day price, and label which one was used.

#### Scenario: Weekend package cheaper
- **WHEN** the package "Weekend" (start Friday, end Sunday, i.e. 2 rental days) costs 18000 and day-by-day would cost 21000 for the same dates
- **THEN** the rental line is the package with 18000 and the label of the package

### Requirement: Minimum rental length
Products SHALL support minimum lengths, globally or for date ranges (e.g. Jaanipäev minimum 2 days). A rental shorter than the minimum covering any of its days SHALL return a `MIN_LENGTH` error with the required number of days.

#### Scenario: Jaanipäev minimum
- **WHEN** the minimum is 2 days for 2027-06-23..2027-06-24 and the rental is only 2027-06-23
- **THEN** the engine returns `MIN_LENGTH` with `requiredDays: 2`

### Requirement: Delivery fee
The engine SHALL calculate delivery from the caller-supplied distance (km) and the company's delivery rule: `free`; `fixed` amount; `per_km` with optional free kilometres and optional minimum fee; or `bands` (distance bands with fixed fees). Distances beyond the maximum delivery distance SHALL return `OUT_OF_AREA`. Self pick-up SHALL give a delivery fee of 0 when the company allows pick-up, and `PICKUP_NOT_AVAILABLE` otherwise. Delivery is charged once per booking unless the rule says `roundTrip: true` (charged twice).

#### Scenario: Free kilometres
- **WHEN** the rule is per_km 100 cents with 10 free km and the distance is 25 km
- **THEN** the delivery fee is 1500

#### Scenario: Distance bands
- **WHEN** bands are 0–20 km = 0, 20–50 km = 2000, 50–80 km = 4000, and the distance is exactly 50 km
- **THEN** the fee is 2000 (upper bound inclusive)

#### Scenario: Too far
- **WHEN** the max delivery distance is 80 km and the distance is 81 km
- **THEN** the engine returns `OUT_OF_AREA`

### Requirement: Extras
Extras SHALL be priced `per_booking`, `per_day` or `per_unit` (× quantity). Mandatory extras SHALL always be included. Optional extras are included only when selected. Unknown extra ids SHALL return `UNKNOWN_EXTRA`.

#### Scenario: Mandatory firewood per day
- **WHEN** mandatory firewood costs 500 per day and the rental is 2 days
- **THEN** the quote includes a firewood line of 1000

### Requirement: Quote breakdown
A successful quote SHALL contain ordered lines (rental days or package, delivery, each extra), each with a label key, quantity, unit amount and line total, plus the grand total, and the list of rule ids that were applied. The total SHALL equal the sum of the lines.

#### Scenario: Totals add up
- **WHEN** any valid quote is calculated
- **THEN** `total` equals the sum of all `lines[].total`

### Requirement: From price
The engine SHALL calculate a product's "from" price as the lowest 1-day rental price over all its day classes and active seasons, excluding delivery and optional extras but including mandatory per-booking extras.

#### Scenario: From price ignores optional extras
- **WHEN** weekday 9000, weekend 12000, optional lights 1000
- **THEN** the from price is 9000

