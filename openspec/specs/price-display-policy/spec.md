# price-display-policy Specification

## Purpose
Decide which price, if any, may be shown for a company given its data status and how recently a public price was checked. Implemented by `priceDisplay` in `src/lib/pricing/`.
## Requirements
### Requirement: Price shown depends on company data status
A single function `priceDisplay(company, request)` SHALL decide what may be shown, based on the company's `priceStatus`:

| priceStatus | Allowed display |
|-------------|-----------------|
| `none` | `ask` (no amount) |
| `public_from` | `from` amount + source + checked date |
| `confirmed` | `estimate` total for the request (with breakdown), or `from` if the request has no dates/location |
| `bookable` | `exact` total for the request, or `from` without dates/location |

The function SHALL NEVER return a calculated total for `none` or `public_from` companies.

#### Scenario: Unclaimed company with a public price
- **WHEN** priceStatus is `public_from` with from price 8000, source URL and checked date 2027-02-10, and the request has dates and an address
- **THEN** the result is `{ kind: "from", amount: 8000, source, checkedAt }` and no total

#### Scenario: Confirmed prices with a full request
- **WHEN** priceStatus is `confirmed` and the request has dates and a distance
- **THEN** the result is `{ kind: "estimate", quote }`, calculated by the price engine

#### Scenario: Quote error for confirmed company
- **WHEN** priceStatus is `confirmed` and the quote returns `OUT_OF_AREA`
- **THEN** the result is `{ kind: "unavailable", reason: "OUT_OF_AREA" }`

### Requirement: Stale public prices hidden
A `public_from` price whose `checkedAt` is more than 180 days before "now" SHALL be shown as `ask`.

#### Scenario: Old price
- **WHEN** checkedAt is 2027-01-01 and now is 2027-07-15
- **THEN** the result is `{ kind: "ask", reason: "STALE" }`

### Requirement: Deterministic time
Functions that depend on the current date SHALL take `now` as a parameter instead of reading the system clock.

#### Scenario: Testable staleness
- **WHEN** `priceDisplay` is called twice with the same inputs and the same `now`
- **THEN** both results are identical

