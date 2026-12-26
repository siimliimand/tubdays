## 1. Contract (do first, commit on its own, before the other changes' task group 1)

- [x] 1.1 Add `worker/index.ts` and `worker/jobs.ts` as in design.md and point `main` at the new entry; build, the site and
      `wrangler dev --test-scheduled` work
- [x] 1.2 Create the EU buckets; add the `BACKUPS` binding to every environment and the test config, and the cron to staging
      and production; regenerate types; typecheck passes

## 2. Export

- [ ] 2.1 Pure helpers in `src/lib/backup/`: SQL value quoting, object naming, which objects to delete, with tests
- [ ] 2.2 Export job with Workers tests: excluded tables, new table, failed write, alert
- [ ] 2.3 Register it in `DAILY_JOBS`

## 3. Restore

- [ ] 3.1 `scripts/backup/restore.ts` and a Workers round-trip test
- [ ] 3.2 Backup, restore and monthly check written in `docs/setup.md`

## 4. Checks

- [ ] 4.1 `npm test`, typecheck, lint and build pass
- [ ] 4.2 On staging, trigger the job, download the file and restore it into a local database
