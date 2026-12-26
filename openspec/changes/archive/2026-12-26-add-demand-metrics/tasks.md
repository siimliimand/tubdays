## 1. Contract (do first, commit on its own, after `add-operator-summary` group 1)

- [x] 1.1 Schema and migration `0009` (`daily_metric`), `METRICS_RATE_LIMIT` in every environment of `wrangler.jsonc`
- [x] 1.2 Admin nav link with an empty guarded `/admin/metrics`; stubs `<SearchMetrics>` around the results on
      `/otsi` (with `data-availability` on each result) and `<MetricsPrivacy>` on the privacy page

## 2. Collecting

- [x] 2.1 Pure functions in `src/lib/metrics/`: body validation, search key, day and week grouping, with tests for
      year ends and DST
- [x] 2.2 `POST /api/metrics` with Workers tests for origin, extra fields, caps, crawlers and the limit
- [x] 2.3 Client component, with tests that one search counts once
- [x] 2.4 Daily snapshot job (in `DAILY_JOBS`, above the summary) and the privacy text

## 3. Report

- [x] 3.1 `/admin/metrics` with an access test

## 4. Checks

- [x] 4.1 `npm test`, typecheck, lint and build pass
- [ ] 4.2 On staging, search with dates from a phone, click a result and see the counts in the admin
