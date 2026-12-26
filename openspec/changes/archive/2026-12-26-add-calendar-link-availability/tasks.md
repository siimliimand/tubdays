## 1. Contract (do first, commit on its own, before the other changes' task group 1)

- [x] 1.1 `calendar_feed` and `busy_interval` tables and migration `0003`; review the SQL
- [x] 1.2 `availabilityKnown`, the `CompanyCard` prop and stub components, placed on their pages
- [x] 1.3 `FREQUENT_JOBS` and dispatch by cron; the 15-minute trigger in staging and production; admin nav link with an empty
      guarded page; typecheck and tests pass

## 2. Feeds

- [x] 2.1 Encryption and the availability rule as pure functions in `src/lib/calendar/`, with boundary and DST tests
- [x] 2.2 Sync job with Workers tests for every scenario; check the cron CPU limit in Cloudflare's docs
- [x] 2.3 Dashboard page with how-to text per calendar service, with access tests

## 3. Visitors

- [x] 3.1 Dates, "only free" and labels in search, with tests
- [x] 3.2 Company page section
- [x] 3.3 Ranking factor and `/kuidas-jarjestame`, with tests

## 4. Checks

- [x] 4.1 Admin report, privacy text and `FEED_KEY` in `docs/setup.md`
- [x] 4.2 `npm test`, typecheck, lint and build pass
- [ ] 4.3 Migrate staging, set `FEED_KEY`, connect a real Google, Apple and Outlook calendar and check each after an edit
