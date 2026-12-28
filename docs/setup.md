# Cloudflare platform setup

How the Cloudflare environments for the portal were created and how to work with them.
The app is built with vinext (Vite) and runs on Cloudflare Workers. Config lives in `wrangler.jsonc`.

## Prerequisites

- Cloudflare account on the **Workers Paid** plan (needed for D1/R2/KV at production scale and for Email Sending).
- Node.js and `npm install` done in the repo.
- Everything lives in the Cloudflare account that holds the `tubdays.com` zone (`account_id` in `wrangler.jsonc`).
  Put `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` for that account in `.env` (git-ignored) and check with
  `npx wrangler whoami`. `vite.config.ts` and `cf-typegen` set `CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV=false`
  so these credentials never become Worker variables. Local-only Worker secrets therefore go in `.dev.vars`.

## Environments

| Environment | Where | Worker name | `ENVIRONMENT` |
|-------------|-------|-------------|---------------|
| local (top level of `wrangler.jsonc`) | `npm run dev` | n/a | `development` |
| `staging` | https://staging.tubdays.com | `portal-staging` | `staging` |
| `production` | https://tubdays.com (not deployed yet) | `portal-production` | `production` |

Custom domains are set with `routes` in `wrangler.jsonc`. The `*.workers.dev` URLs are off, so they cannot
bypass Cloudflare Access.

Only `production` may be indexed by search engines: `src/proxy.ts` sends `X-Robots-Tag: noindex, nofollow`
everywhere else.

Bindings and vars are **not inherited** by named environments, so each environment repeats them in `wrangler.jsonc`.
Resource IDs are not secrets and are committed. Secrets go in `wrangler secret put <NAME> --env <env>`.

## Creating the resources (already done)

All data is kept in the EU.

```bash
# D1 (EU jurisdiction)
npx wrangler d1 create portal-staging --jurisdiction=eu
npx wrangler d1 create portal-production --jurisdiction=eu

# R2 (EU jurisdiction)
npx wrangler r2 bucket create portal-files-staging --jurisdiction eu
npx wrangler r2 bucket create portal-files-production --jurisdiction eu
# Note: inspecting an EU bucket needs the jurisdiction flag too:
npx wrangler r2 bucket info portal-files-staging -J eu

# KV
npx wrangler kv namespace create portal-cache-staging
npx wrangler kv namespace create portal-cache-production
```

Copy the returned IDs into `wrangler.jsonc` (`database_id` for D1, `id` for KV; R2 uses the bucket name plus
`"jurisdiction": "eu"`).

### Resource IDs

| Resource | Staging | Production |
|----------|---------|------------|
| D1 `DB` | `portal-staging` / `54077cf2-0c85-431f-9c1a-31e5fbb8c7bf` | `portal-production` / `bedadc99-97d8-4287-852b-d4aa3110aa7e` |
| R2 `FILES` | `portal-files-staging` (EU) | `portal-files-production` (EU) |
| KV `CACHE` | `91a253713d844bb086d74b1ee83eb574` | `ef36933ffe5447d2a4fc1991414998e3` |
| Email `EMAIL` | `send_email` binding | `send_email` binding |

## Local development

```bash
npm run dev      # http://localhost:5173
```

D1, R2, KV and email are emulated locally. No Cloudflare credentials are needed. The local email transport logs to the console.

After any change to `wrangler.jsonc` (bindings or vars), regenerate the types:

```bash
npm run cf-typegen   # rewrites worker-configuration.d.ts
```

## Database

The schema is in `src/lib/db/schema.ts`; D1 runs the SQL in `migrations/`.

```bash
npm run db:generate                                        # after a schema change; review the SQL
npx wrangler d1 migrations apply DB --local
npx wrangler d1 migrations apply DB --env staging --remote # then production
```

Seed the places table (repeatable): `npm run seed:places -- --env local` (or `staging`, `production`).

Loading company data from the research CSV: [data/README.md](data/README.md#importing).

## Deploying

```bash
npm run deploy:staging
npm run deploy:production   # from main; asks you to type "production"
```

Both run `scripts/deploy.sh`, which stops at the first failure:

1. Refuses uncommitted changes (`openspec/`, `docs/` and Markdown files don't count).
2. Typecheck, lint and tests.
3. Applies the D1 migrations to that environment.
4. Builds and deploys.
5. Checks that `/api/health` and `/sitemap.xml` answer.

The migrations run while the old code is still serving, and a rollback does not undo them, so each has to work with
the code before it: add tables and columns, and remove them only once nothing reads them. Secrets, buckets, map tiles
and place data are one-time setup and not part of the script.

**Warning:** do not pass `--config dist/server/wrangler.json` together with `--env`. Wrangler then appends the
environment name to the already generated name and creates a stray Worker called `portal-staging-staging`.
Use the npm scripts, which let vinext generate the config.

### Rollback

```bash
npx wrangler rollback --env staging      # or --env production
npx wrangler deployments list --env production
```

### Workers Builds (CI)

`portal-staging` is connected to https://github.com/siimliimand/tubdays (connected 2026-12-26). Every push to
`main` builds and deploys staging:

- Build command: none (`deploy:staging` builds).
- Deploy command: `npm run deploy:staging`, so it runs the checks and migrations too. The build's API token needs
  permission to edit D1.
- Preview builds for other branches: off.

Production is deployed manually with `npm run deploy:production`. Before the first production deploy, set the
Turnstile secret: `npx wrangler secret put TURNSTILE_SECRET_KEY --env production`.

Outside production the inquiry form emails no company or customer. To receive its mail on staging, set a test address:
`npx wrangler secret put EMAIL_TEST_RECIPIENT --env staging`. Without it, inquiries are stored as not sent.

## Company photos

The Images binding (`IMAGES` in `wrangler.jsonc`, nothing to create) resizes each upload into two WebP files in `FILES`
under `photos/`; the original is not kept. An upload is two transformations. The first 5,000 unique ones a month are
included, then $0.50 per 1,000. Local development and tests use an offline simulator, so check real uploads on staging.

**Photos are not in the database backup.** If the bucket is lost, companies have to upload them again.

A complaint about a photo arrives at the contact address. Delete it on the company's admin page
(`/admin/companies/<id>`): it leaves the pages and storage at once, though a browser may keep its copy for a day.

## Company emails

Invitations (`/admin/outreach`) and the monthly statistics go from `noreply@uudised.tubdays.com` (`OUTREACH_FROM`).
The subdomain is their own, so a spam complaint there does not touch login links or inquiries. Replies go to
`info@tubdays.com`.

Set up on 2026-12-26 (account-wide or per environment, as noted):

1. **Sending subdomain** `uudised.tubdays.com`: `npx wrangler email sending enable uudised.tubdays.com`. SPF, DKIM and
   DMARC (`p=reject`) records were added automatically.
2. **`LINK_KEY`**, which signs the opt-out links, set on staging and production. A copy of both is in the git-ignored
   `.env.link-keys`; move it to the password manager. For local development put any `LINK_KEY` in `.dev.vars`.

   ```bash
   openssl rand -base64 32                              # keep a copy
   npx wrangler secret put LINK_KEY --env staging       # and --env production
   ```

   Changing it breaks the opt-out links of every email already sent. Without it nothing is sent.
3. **Contact address.** Email Routing is on for `tubdays.com`, and the rule "Portal contact address" forwards
   `info@tubdays.com` to the owner's mailbox (`npx wrangler email routing rules list tubdays.com`). Other addresses
   are dropped.

Still to do in each environment before its first email:
`npx wrangler d1 migrations apply DB --env staging --remote` (then production).

Outside production both emails go to `EMAIL_TEST_RECIPIENT` or nowhere: without it `/admin/outreach` refuses to send
and the statistics job sends nothing.

Before the first real invitation: a lawyer's review of the text and of `/privaatsus`, and the portal owner's legal
name and registry code in the sender line (`outreach.email.sender` in `src/lib/i18n/et.ts`). Send a few first and
check in the received message's headers that SPF, DKIM and DMARC pass and that it did not land in spam.

The statistics email is sent by the daily job on the 1st of a month; one that failed is tried again up to the 7th.

## Booking requests

`wrangler.jsonc` declares a Workflow per environment (binding `BOOKING_WORKFLOW`, `booking-<environment>`) and the
`BOOKING_RATE_LIMIT` rate limit. Both are created by a deploy; there is nothing to set up by hand. `npm run dev` runs
Workflows locally.

Booking uses what is already set up: Turnstile, the site's sender address, the daily cron (which corrects statuses and
erases old personal data) and, outside production, `EMAIL_TEST_RECIPIENT` for every booking email. Each Workflow
instance holds only the booking's id. A lost instance costs a reminder: holds end by themselves.

Before the first real booking: a lawyer's review of `/firmade-tingimused` (with the data processing agreement) and of
the booking section of `/privaatsus`. Companies that accepted earlier terms are asked on their dashboard to accept the
new ones, and booking stays off until they do.

## Calendar links

Companies' calendar links are stored encrypted with `FEED_KEY`, 32 random bytes in base64, one per environment:

```bash
openssl rand -base64 32                                   # keep a copy in the password manager
npx wrangler secret put FEED_KEY --env production         # and --env staging
```

For local development put `FEED_KEY=...` in `.dev.vars`. Without the key no calendar can be added or read. If it is
lost or changed, the stored links can't be read and companies have to paste them again, so keep the copy outside
Cloudflare.

A second cron (`*/15 * * * *`, staging and production) reads up to 20 calendars per run, least recently tried first.
A cron that runs more often than hourly has 30 s of CPU time on Workers Paid; a run stops early at about half of that
and the next one carries on. `/admin/calendars` shows how many claimed companies have a working calendar.

## Backups

A daily job (`worker/jobs.ts`, cron `0 1 * * *` UTC in staging and production) writes every application table to
`d1/<environment>/<UTC time>.sql.gz` in a private EU bucket, `portal-backups-<environment>`. No route of the site
reads that bucket. It keeps 90 days, and always the newest 7. The file holds data only (the schema comes from
`migrations/`), without the `session` and `login_token` tables.

The buckets were created with `npx wrangler r2 bucket create portal-backups-<env> --jurisdiction eu`.

**Alerts.** Set the address once per environment. Without it a failure only shows in the Worker logs.

```bash
npx wrangler secret put ALERT_EMAIL --env production   # and --env staging
```

**Monthly check.** The alert only covers runs that start, so once a month open R2 > `portal-backups-production` in
the dashboard (EU jurisdiction) and check that there is a file from today or yesterday and that its size has not
dropped.

**Running it by hand.** Locally: `npm run build`, then `npx wrangler dev --config dist/server/wrangler.json` and open
`http://localhost:8787/cdn-cgi/handler/scheduled`. On staging or production: Workers & Pages > the Worker > Settings >
Triggers, or change the cron for one deploy.

### Restoring

For a mistake in the last 30 days, D1 Time Travel is quicker (`npx wrangler d1 time-travel restore`). Use a backup
file when the database or the history is gone.

1. Download the file from the dashboard, or with its name:

   ```bash
   npx wrangler r2 object get portal-backups-production/d1/production/<file>.sql.gz --file backup.sql.gz --remote -J eu
   ```

2. Make an empty database with the schema. For a real recovery, create a new D1 database
   (`npx wrangler d1 create <name> --jurisdiction=eu`), put its name and ID under the environment in
   `wrangler.jsonc`, and migrate it: `npx wrangler d1 migrations apply DB --env production --remote`.
   To only inspect a backup, use a throwaway local one:
   `npx wrangler d1 migrations apply DB --local --persist-to .wrangler/restore`.
3. Load the file. The script refuses a database that already has rows.

   ```bash
   npx tsx scripts/backup/restore.ts backup.sql.gz --env production                  # the new database
   npx tsx scripts/backup/restore.ts backup.sql.gz --persist-to .wrangler/restore   # a local look
   ```

4. Deploy, so that the Worker uses the new database. Everyone has to sign in again.
5. Delete the downloaded file: it contains personal data.

## Operator summary

The last daily job emails what needs attention: a job that failed or stopped, pending removal requests and manual
claims, inquiries that failed to send and calendars that have not been read for over 24 hours. On a quiet day nothing
is sent. On Mondays the email always goes, with the week's counts, so **a Monday without it means the cron or the
email is broken**. It holds counts, job names and `/admin` links, no personal data.

Set the recipient once per environment. It is a secret so that the address is not committed. Without it nothing is
sent and the Worker logs say so once a run.

```bash
npx wrangler secret put OPERATOR_EMAIL --env production   # and --env staging
```

Outside production the email goes to `EMAIL_TEST_RECIPIENT` instead, so set both on staging; without the test address
nothing is sent. To run it now, trigger the daily cron as under [Backups](#backups).

Job runs are counted per day in `job_run` and kept for 90 days. The full error of a failed job is only in the Worker
logs.

## Dashboard settings

Domain `tubdays.com`, sender `noreply@mail.tubdays.com`. State on 2026-12-26:

- [x] **Email Sending** enabled for `mail.tubdays.com` (`npx wrangler email sending enable mail.tubdays.com`);
  SPF, DKIM and DMARC (`p=reject`) records were added automatically. A new domain rejects sends for a few minutes.
- [x] **Test email from staging** accepted for delivery to the owner's address.
- [x] **Company emails**: sending on `uudised.tubdays.com`, `LINK_KEY`, forwarding of `info@tubdays.com`. See
  [Company emails](#company-emails).
- [ ] **Company emails checked** on staging: SPF, DKIM and DMARC pass and a reply to `info@tubdays.com` arrives.
  A test email sent with wrangler reached the owner on 2026-12-26.
- [x] **Cloudflare Access**: "Portal admin" covers `staging.tubdays.com/admin` and "Portal admin (production)" covers
  `tubdays.com/admin`. Keep one application per hostname: with both in one, login redirected to the hostname without DNS
  (NXDOMAIN). Both use the policy "Portal owner only" (the owner's email), One-time PIN login.
  Admin pages also verify the Access token (`src/lib/access.ts`) using `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` in
  `wrangler.jsonc`; update `ACCESS_AUD` if an application is recreated. Add `/api/admin` when admin APIs exist.
- [x] **AI crawlers**: AI bot blocking and Bot Fight Mode are off, and Cloudflare does not manage `robots.txt`.
  See [07-ai-assistants.md](07-ai-assistants.md).
- [x] **Turnstile** widget `portal` for `localhost`, `staging.tubdays.com`, `tubdays.com`. The site key is
  `TURNSTILE_SITE_KEY` in `wrangler.jsonc`; the secret is a Worker secret (staging set).
- [ ] **Web Analytics token**
  1. Dashboard > Analytics & Logs > Web Analytics > Add a site (`tubdays.com`; no cookies are set).
  2. Copy the beacon token into `CF_WEB_ANALYTICS_TOKEN` under `env.production.vars` in `wrangler.jsonc` and deploy.
     The beacon renders only when `ENVIRONMENT` is `production` and the token is non-empty.

## Map tiles

The map reads one PMTiles file for Estonia from R2 (`FILES`, key `tiles/<file>`), served by `/tiles/<file>`.
`TILES_FILE` in `wrangler.jsonc` (once per environment) names the current file.

### Updating the tiles

1. Pick a recent build date from <https://maps.protomaps.com/builds> (only about a week is kept) and run
   `BUILD_DATE=<YYYYMMDD> npm run tiles:build`. This writes `.tiles/estonia-<YYYYMMDD>.pmtiles` (about 185 MB)
   and `.tiles/manifest.json`.
2. Upload it. Never overwrite an existing name: browsers and the edge cache keep it for a year.

   ```bash
   F=estonia-<YYYYMMDD>.pmtiles
   npx wrangler r2 object put portal-files-local/tiles/$F --file .tiles/$F --local            # for npm run dev
   npx wrangler r2 object put portal-files-staging/tiles/$F --file .tiles/$F --remote -J eu
   npx wrangler r2 object put portal-files-production/tiles/$F --file .tiles/$F --remote -J eu
   ```

3. Change `TILES_FILE` in `wrangler.jsonc`, run `npm run cf-typegen`, and deploy. Upload **before** deploying.
4. Keep the previous file for a few days (open pages still use it), then delete it.

A new developer also needs step 1 and the `--local` upload once, or the map shows markers on an empty background.
Test the component at `/dev/map` (not available in production).

State on 2026-12-26: `estonia-20261226.pmtiles` is in the staging bucket, not yet in production.
