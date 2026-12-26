## Context

`priceDisplay` in `src/lib/pricing/` already returns `estimate` for a `confirmed` company given `pricing` (product
prices, delivery rule, extras). The database stores only `public_price`, `product` and `delivery_rule`, and
`src/lib/directory/price.ts` never passes `pricing`.

## Goals / Non-Goals

**Goals:** confirmed companies show a total that is complete (rental, delivery, mandatory extras) or show none.

**Non-Goals:** seasons and date packages (the engine supports them; entering them comes with booking), driving
distance, booking, the public API (docs/04 §4.6).

## Decisions

- **Tables (migration `0006`, add only).**
  `product_rate(product_id pk → product, weekday, weekend?, holiday?, extra_day?, min_days?, confirmed_at)`;
  `extra(id, company_id → company, name, price_type per_booking|per_day|per_unit, price, mandatory)`.
  Amounts are integer cents including VAT; `min_days` is 1–14.
- **Who.** Only a claimed company with accepted terms. Rates of a company that is no longer claimed are ignored.
- **Price status.** Saving the first rate sets `price_status = 'confirmed'`; removing the last one puts it back to
  `public_from` or `none`. Saving needs a ticked "prices include every mandatory fee".
- **"From" price.** For an active product with a fresh rate, `readCompanies` emits a `DirectoryPrice` from the
  engine's `fromPrice` (lowest day plus mandatory per-booking extras, no delivery), dated `confirmed_at`, with the
  company page as source. It replaces that product's public price. `priceFor` treats `confirmed` like `public_from`,
  so cards, JSON-LD, the price guide and the price sort need no other change.
- **Staleness.** A rate confirmed more than 180 days ago is ignored (`PRICE_STALE_DAYS`). "Still correct" updates
  `confirmed_at` as well as public prices; "remove prices" deletes rates and extras.
- **When there is a total.** All of: fresh rate, a start date, and a way to get the tub:
  - *delivery*: a customer point, a known fee type, and the point inside the company's service area;
  - *pick-up*: the company offers it.
  Otherwise the "from" price is shown with the reason. A total never leaves out a fee it can't work out.
- **Dates.** The URL's days are inclusive (`kuupaev`, `kuni`); the engine's `end` is exclusive, so `end = last + 1`.
  At most 14 days. Calendar dates only, so DST has no effect.
- **Distance.** Straight line from the company base, shown as such, with the label "hinnanguline".
- **Several products.** A card shows the cheapest total among active products matching the type filter.
- **Where it runs.** Search results are already rendered per request: `estimatesFor(companies, query, now)` returns a
  map by slug. The company page stays cached; `<PriceEstimator slug>` is a client component calling
  `GET /api/companies/<slug>/quote?from&to&mode&lat&lng&extra=<id>:<qty>`, reusing `/api/address` for the address.
  Result cards add the dates and rounded point to the company link so the calculator is prefilled.

## Risks / Trade-offs

- [Totals are higher than others' "from" prices and look expensive] → the price sort compares "from" prices only;
  the ranking page says so.
- [Straight-line distance understates a per-km fee] → labelled estimate, and the breakdown shows the distance used.
- [Rolling the code back leaves companies `confirmed` with no readable price] → they show "ask the company" until the
  new code is back; nothing is lost.
