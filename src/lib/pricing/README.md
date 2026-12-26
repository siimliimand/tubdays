# Pricing engine

The one place prices are calculated, for search, company pages, the widget, the API and AI tools.
Pure functions: no framework, database or system clock. Import from `@/lib/pricing`.

- Amounts are **integer euro cents**, VAT included.
- Dates are `YYYY-MM-DD` calendar dates (`Europe/Tallinn`), so daylight saving has no effect.
- `end` is **exclusive**: 12–13 June is one day.
- Functions that need today's date take it as `now`.

## Use

```ts
import { localDate, priceDisplay, quote } from "@/lib/pricing";

const product = {
  id: "wood-tub",
  prices: { weekday: 9000, weekend: 12000 },
  extraDay: 5000,
};
const deliveryRule = { id: "delivery", type: "per_km", perKm: 100, freeKm: 10 } as const;
const extras = [{ id: "wood", name: "Küttepuud", priceType: "per_day", price: 500, mandatory: true }] as const;

const result = quote(product, deliveryRule, extras, {
  start: localDate("2027-06-11"), // Friday
  end: localDate("2027-06-13"),
  fulfilment: { type: "delivery", distanceKm: 25 },
});
// 12000 (Fri) + 5000 (extra day) + 1500 (15 km) + 1000 (firewood) = 19500
```

On anything customers see, call `priceDisplay(company, request, now)` instead of `quote`. It enforces
which price a company's data status allows:

| `priceStatus` | Result |
|---|---|
| `none` | `ask` |
| `public_from` | `from` with source and checked date; `ask` once older than 180 days |
| `confirmed` | `estimate`, or `from` until dates and location are known |
| `bookable` | `exact`, or `from` until dates and location are known |

`confirmed` and `bookable` return `unavailable` with a reason when no quote is possible.

## Rules

**Day class.** `holiday` (Estonian public holidays) beats `weekend` (default Fri, Sat, Sun) beats `weekday`.

**Price of a day.** For the day's class: season price, else base price. If neither exists, try the next
class (holiday → weekend → weekday). So on a holiday, a base `holiday` price beats a season `weekend`
price. Seasons have exact dates, both ends included; they don't repeat yearly. If several match, the
shortest wins, then the first listed.

**Extra days.** With `extraDay`, every day after the first costs that, whatever its class or season.
`holidayOverridesExtraDay` keeps the holiday price on holidays.

**Packages.** Match only the exact start weekday and length (`{ startDay: 5, length: 2 }` is Fri–Sun).
The package is used when it costs no more than day-by-day, including on holidays.

**Minimum length.** Global, or for rentals touching a date range. The strictest rule applies.

**Delivery.** `free`, `fixed`, `per_km` or `bands`.
- `per_km`: free kilometres are subtracted, the rest is rounded up to whole km. `minFee` applies to every
  delivery, also one within the free kilometres.
- `bands`: upper bound inclusive. Beyond the last band (or `maxKm`) is `OUT_OF_AREA`.
- `roundTrip` charges twice. Self pick-up is free if `selfPickup` is set.

**Extras.** `per_booking`, `per_day` or `per_unit` × quantity (1–1000). Mandatory ones are always included.

**From price.** Lowest 1-day price over base prices, 1-day packages and seasons that haven't ended, plus
mandatory **per-booking** extras. Mandatory per-day and per-unit extras, delivery and minimum length are
not reflected.

## Errors

`quote` returns `{ ok: false, error }` with `INVALID_RANGE`, `MIN_LENGTH`, `INVALID_DISTANCE`,
`OUT_OF_AREA`, `PICKUP_NOT_AVAILABLE`, `UNKNOWN_EXTRA` or `INVALID_QUANTITY`. It throws only when the
company data itself holds an amount that isn't a non-negative integer.

Lines carry a `labelKey` and `params` for the UI to translate; extra and package names are the
company's own text.
