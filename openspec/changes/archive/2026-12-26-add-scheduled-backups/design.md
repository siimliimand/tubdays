## Context

`wrangler.jsonc` points `main` at `vinext/server/fetch-handler`, which has no `scheduled` handler, and no cron is
configured. vinext documents delegating to `vinext/server/app-router-entry` from a custom Worker.

## Goals / Non-Goals

**Goals:** a copy of the data outside D1, every day, that has been proven to restore.

**Non-Goals:** backing up R2 or KV (tiles are rebuildable, KV is cache), an admin UI, off-Cloudflare copies.

## Contract

```ts
// worker/jobs.ts
export interface JobContext { env: Cloudflare.Env; now: Date }
export interface DailyJob { name: string; run(context: JobContext): Promise<void> }
export const DAILY_JOBS: DailyJob[];
```

Other changes add one entry to `DAILY_JOBS` and keep their job's code in their own `src/lib/` folder.

## Decisions

1. **`worker/index.ts`** exports `fetch` (delegating to vinext) and `scheduled`. Jobs run one after another; one that
   throws is logged and does not stop the rest.
2. **Cron `0 1 * * *`** (UTC, so 03:00 or 04:00 in Tallinn) in staging and production.
3. **Export through the D1 binding**, not the D1 REST export API: no account API token has to live in the Worker. Table
   names come from `sqlite_master`, so tables added later are included without changes here. All reads go in one `batch()`,
   which is one transaction.
4. **Data only**, as `INSERT` statements behind `PRAGMA defer_foreign_keys = true`. The schema comes from `migrations/`; the
   file header lists the applied migrations.
5. **Excluded:** `sqlite_*`, `_cf_*`, `d1_migrations`, and the short-lived `session` and `login_token` tables.
6. **Separate bucket `BACKUPS`** (`portal-backups-<env>`, EU), not a prefix in `FILES`, which the site serves files from.
7. **Retention:** delete objects older than 90 days, but always keep the newest 7, so a long outage cannot empty the bucket.
8. **Alerting:** a failure is logged, and emailed to the `ALERT_EMAIL` secret when set. The address is a secret so it is not
   in the repository.

## Risks / Trade-offs

- [The custom entry breaks the vinext build or `vinext-cloudflare deploy`] → Task 1.1 proves it on staging before anything else.
- [The export is built in memory] → Fine for megabytes. Log the size and alert above 50 MB; referral events are what grows.
- [Deleted personal data stays in backups up to 90 days] → Say so in the privacy policy (`add-inquiry-form` owns that text).
- [A silent cron] → The alert only covers runs that start. `docs/setup.md` adds a monthly look at the bucket.
