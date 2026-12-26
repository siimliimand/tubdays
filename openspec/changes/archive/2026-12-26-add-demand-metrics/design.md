## Context

`referral_event` holds company, type, page, channel and time, and must get no more columns (docs/05). Availability on
`/otsi` is computed per request.

## Goals / Non-Goals

**Goals:** answer "do people search with dates?" and "do free results get clicked more?".

**Non-Goals:** visitor tracking, funnels per person, per-company figures, replacing Web Analytics.

## Decisions

- **One table**, `daily_metric(day, metric, dimension, count)`, unique on the first three; day in Europe/Tallinn.
  Migration `0009`.
- **Counted from the browser**, so crawlers and server re-renders are mostly left out. `<SearchMetrics>` wraps the
  result list:
  - once per distinct search (dates and place) per page load: `search` by `dated`/`undated` and `located`/`anywhere`;
    for a dated search, `result_shown` by `free`/`booked`/`unknown`;
  - on a click of a result of a dated search: `result_click` by its availability (`sendBeacon`).
  A visit with neither a date nor a place is not a search.
- **`POST /api/metrics`** takes a strict body, caps shown counts at 200, checks `Origin`, ignores crawlers, is rate
  limited (`METRICS_RATE_LIMIT`, 30 a minute) and answers 204. The IP is used by the limiter only.
- **No cookie or storage** in the browser, so no consent banner (docs/05).
- **Snapshot** job: sets (not adds) `companies` by `listed`, `claimed`, `confirmed_prices`, `calendar_working`.
- **Report** `/admin/metrics`: weekly sums for 12 weeks and click rate per availability, marked indicative under
  100 shown results.

## Risks / Trade-offs

- [Anyone can post false counts] → origin check, rate limit and caps; the numbers guide one person's decision and
  carry no money.
- [Repeat visits inflate searches] → accepted; compare weeks, not absolute totals.
- [Free results may rank differently, which also affects clicks] → the report says it is not a controlled test.
