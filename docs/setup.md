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
npm run build            # check the build first
npm run deploy:staging   # vinext-cloudflare deploy --env staging
npm run deploy:production
```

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
- Deploy command: `npm run deploy:staging`.
- Preview builds for other branches: off.

Production is deployed manually with `npm run deploy:production`. Before the first production deploy, set the
Turnstile secret: `npx wrangler secret put TURNSTILE_SECRET_KEY --env production`.

## Dashboard settings

Domain `tubdays.com`, sender `noreply@mail.tubdays.com`. State on 2026-12-26:

- [x] **Email Sending** enabled for `mail.tubdays.com` (`npx wrangler email sending enable mail.tubdays.com`);
  SPF, DKIM and DMARC (`p=reject`) records were added automatically. A new domain rejects sends for a few minutes.
- [x] **Test email from staging** accepted for delivery to the owner's address.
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
