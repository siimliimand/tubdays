## 1. Contract (do first, commit on its own, after `add-price-estimates` group 1)

- [x] 1.1 Schema and migration `0007` (`company_reminder`)

## 2. Rules and sending

- [x] 2.1 Pure functions in `src/lib/reminders/`: price stage and failing feeds, with tests for 149/150/180/181 days,
      exactly 24 h, never-read feeds, the all-failing case and the DST weekends
- [x] 2.2 Estonian email texts
- [x] 2.3 Daily job with once-only rows and retry, with Workers tests
- [x] 2.4 Add the job to `DAILY_JOBS`

## 3. Checks

- [x] 3.1 `npm test`, typecheck, lint and build pass
- [ ] 3.2 On staging, age a test company's price and check the email arrives once at the test recipient
