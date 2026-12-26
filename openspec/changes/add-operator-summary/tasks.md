## 1. Contract (do first, commit on its own, after `add-company-reminders` group 1)

- [x] 1.1 Schema and migration `0008` (`job_run`)
- [x] 1.2 Runner records each run; an empty `operator-summary` job last in `DAILY_JOBS`, with tests

## 2. Summary

- [x] 2.1 Pure functions in `src/lib/operator/`: attention items and message, with tests for missed runs, Monday at
      the day boundary, DST and an empty day
- [ ] 2.2 Queries and the job, with Workers tests including no recipient and no personal data
- [ ] 2.3 Delete job records older than 90 days
- [x] 2.4 Describe the `OPERATOR_EMAIL` secret in `docs/setup.md`

## 3. Checks

- [ ] 3.1 `npm test`, typecheck, lint and build pass
- [ ] 3.2 On staging, set the secrets, trigger the daily cron and read the email
