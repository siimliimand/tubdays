## Why

Phase 1a is not done without a daily D1 export to R2 (docs/02 §2.9, docs/04 §4.7), and nothing does it yet. D1 Time Travel
alone does not survive a deleted database or account mistake, and after launch the database holds data that exists nowhere
else: admin edits, outreach history and referral events. The same change gives the Worker its first scheduled handler, which
later features use for daily clean-up.

## What Changes

- A custom Worker entry that keeps serving the site and also runs a daily cron.
- A small registry of daily jobs that other changes add to.
- A daily gzip SQL export of the database to a private R2 bucket, kept for 90 days, with an alert when it fails.
- A restore script and a documented, tested restore procedure.

Implements docs/04 §4.1 (Cron Triggers), §4.7 (backups). Roadmap phase 1a.

## Capabilities

### New Capabilities
- `database-backups`: scheduled export, retention, alerting and restore.

### Modified Capabilities

## Impact

- **Owns:** `worker/`, `src/lib/backup/`, `scripts/backup/`, `test/workers/backup.test.ts`, the backup section of `docs/setup.md`.
- **Shared, edited in task group 1 only:** `wrangler.jsonc`, `worker-configuration.d.ts`, `test/workers/wrangler.jsonc`.
- **Depends on:** nothing. `add-inquiry-form` and `add-company-claim-and-dashboard` register one daily job each through the
  registry published in task group 1.
- **Cloudflare:** two new EU R2 buckets, a cron trigger, an optional `ALERT_EMAIL` secret. No new dependencies.
