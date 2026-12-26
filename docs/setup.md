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

### Workers Builds (CI) - TODO

The repo is at https://github.com/siimliimand/tubdays (public). Connecting it is still to do:

1. Use the Cloudflare account that holds `tubdays.com`.
2. Cloudflare dashboard > Workers & Pages > the Worker > Settings > Builds > Connect to GitHub, pick the repo.
3. Staging Worker (`portal-staging`): production branch `main`, build command `npm run build`, deploy command `npm run deploy:staging`. It deploys on every push to `main`.
4. Production Worker (`portal-production`): trigger manually or on a version tag (for example `v*`), deploy command `npm run deploy:production`.
5. Set the build environment variables the build needs (none yet).

## Manual dashboard checklist

Things that cannot be done from the repo. Tick them when done and note the date.

The domain is `tubdays.com`; the sender is `noreply@mail.tubdays.com`. The API token also needs these permissions
for the remaining steps if they are done from the command line: Turnstile (edit), Email Sending (edit),
Bot Management (edit).

- [ ] **Email Sending for the domain**
  1. Dashboard > Compute (Workers) > Email Service > Email Sending > Onboard domain; use a subdomain such as `mail.<domain>` so the main domain's mail is unaffected.
  2. Add the DNS records Cloudflare shows: SPF (TXT), DKIM (TXT/CNAME) and a DMARC record (`_dmarc.mail.<domain>`, start with `p=none`, move to `quarantine` after checking reports).
  3. Wait until the dashboard shows the domain as verified.
  4. `EMAIL_FROM` is already set to `noreply@mail.tubdays.com`; onboard `mail.tubdays.com` to match.
- [ ] **Real test email from staging**: with the domain verified, trigger a send from the deployed staging Worker to a verified address and confirm it arrives (not in spam) and that headers show SPF, DKIM and DMARC pass.
- [ ] **Cloudflare Access on `/admin*`**
  1. Zero Trust > Access > Applications > Add > Self-hosted.
  2. Application domain: the staging and production hostnames with path `/admin*` (add `/api/admin*` when admin APIs exist).
  3. Policy: Allow, include Emails = the owner's email only (one-time PIN login).
  4. Open `/admin` in a private window and confirm the login prompt appears.
- [ ] **AI Crawl Control** (see [07-ai-assistants.md](07-ai-assistants.md))
  1. Dashboard > the domain > AI Crawl Control (bot settings). Decide per crawler; allow at least the search and answering crawlers: OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User, PerplexityBot (check current names).
  2. Check that **Bot Fight Mode** / Super Bot Fight Mode does not block these crawlers (Security > Bots). Add a skip rule or allow list if needed.
  3. Keep `robots.txt` consistent with these choices.
- [ ] **Turnstile site key**
  1. Dashboard > Turnstile > Add widget; add the staging and production hostnames.
  2. Store the **site key** as a var in `wrangler.jsonc` (e.g. `TURNSTILE_SITE_KEY`); it is public.
  3. Store the **secret key** with `npx wrangler secret put TURNSTILE_SECRET_KEY --env staging` (and `--env production`). Never commit it.
- [ ] **Web Analytics token**
  1. Dashboard > Analytics & Logs > Web Analytics > Add a site (use the production hostname; no cookies are set).
  2. Copy the beacon token into `CF_WEB_ANALYTICS_TOKEN` under `env.production.vars` in `wrangler.jsonc` and deploy. The beacon renders only when `ENVIRONMENT` is `production` and the token is non-empty.
