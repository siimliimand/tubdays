## Why

A claimed company can only publish a "from" price, so a visitor who knows their dates and address still has to ask what
it will cost. The plan promises an estimated total for companies that confirm their prices (docs/02 §2.4). The pricing
engine already calculates it; nothing stores the prices it needs.

## What Changes

- A dashboard page where a claimed company enters per-product day prices (weekday, weekend, holiday, extra day,
  minimum days) and its extras, and confirms that they include every mandatory fee.
- An estimated total with a breakdown: on search results for the chosen dates and place, and in a calculator on the
  company page.
- Confirmed prices go stale after 180 days, like public ones.
- "From" prices of these companies come from the confirmed prices, so cards, guides and structured data follow.
- Sorting by price compares "from" prices for every company, never a total with delivery against one without.

## Capabilities

### New Capabilities

- `price-estimates`: entering confirmed prices and showing estimated totals.

### Modified Capabilities

- `company-dashboard`: company-supplied prices may lead to a calculated total.
- `location-search`: what the price sort compares.

## Impact

- **Phase / docs**: Phase 1b, docs/02 §2.4 and docs/10 §10.3. The price rules are also the base of Phase 2 (docs/03 §3.4).
- **Owns**: `src/lib/estimate/`, `src/components/estimate/`, `src/app/minu/[slug]/hinnad/`,
  `src/app/api/companies/[slug]/quote/`, `src/lib/directory/{read,price}.ts`, `src/lib/account/{edit,completeness}.ts`,
  `src/components/company/{CompanyCard,PriceText}.tsx`.
- **Contract (group 1, first of this wave)**: migration `0006` and stubs in the search, company and dashboard pages.
- **Depends on**: nothing unimplemented. `add-company-reminders` reads the confirmation dates this adds.
- **Data**: two new tables. No new personal data.
