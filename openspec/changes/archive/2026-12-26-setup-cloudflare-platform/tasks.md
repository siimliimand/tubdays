## 1. Prove the deployment path

- [x] 1.1 Read vinext docs and `node_modules/next/dist/docs/`; check that the scaffold's Next.js version is supported (pin if necessary)
- [x] 1.2 Run `vinext init` on the scaffold; confirm `npm run dev` and `npm run build` work
- [x] 1.3 Deploy the unchanged home page to a `*.workers.dev` URL and confirm HTTP 200 (if blocked, try the OpenNext adapter and record the reason in design.md)

## 2. Environments and bindings

- [x] 2.1 Create staging and production D1 databases with `--jurisdiction=eu`; R2 buckets with EU jurisdiction; KV namespaces
- [x] 2.2 Write `wrangler.jsonc` with local, `staging` and `production` environments and bindings `DB`, `FILES`, `CACHE`, `EMAIL`
- [x] 2.3 Generate binding types (`wrangler types`) and add `src/lib/env.ts` with `getEnv()` and `MissingBindingError`
- [x] 2.4 Add `npm run deploy:staging` / `deploy:production` scripts; connect the repo to Workers Builds (staging on main, production on tag or manual)
- [x] 2.5 Document the setup commands in `docs/setup.md`

## 3. Email

- [x] 3.1 Enable Email Sending for the domain in the Cloudflare dashboard (SPF/DKIM/DMARC on a `mail.` subdomain)
- [x] 3.2 Implement `src/lib/email/` with `sendEmail()`, Cloudflare and console transports, `EmailSendError`
- [x] 3.3 Unit tests: validation (missing text), transport selection, error mapping
- [x] 3.4 Send a real test email from staging to a verified address

## 4. Health, layout, analytics

- [x] 4.1 Implement `GET /api/health` checking D1, R2, KV and the email binding; return 200 or 503
- [x] 4.2 Workers-pool test for the health endpoint, with one binding failing
- [x] 4.3 Set `<html lang="et">`, add `src/lib/i18n/et.ts` + `t()` helper, and replace the scaffold home page text with a placeholder in Estonian
- [x] 4.4 Add the Cloudflare Web Analytics beacon in production only

## 5. Tooling

- [x] 5.1 Replace or create `vitest.config.ts` with `unit` and `workers` projects; make sure the existing `src/lib/**` tests still run
- [x] 5.2 `npm test`, `npm run lint`, `npm run typecheck` pass

## 6. Manual dashboard checklist (record each in docs/setup.md)

- [x] 6.1 Cloudflare Access policy protecting `/admin*` (owner's email only)
- [x] 6.2 AI Crawl Control: allow search/answer AI crawlers; check that Bot Fight Mode doesn't block them
- [x] 6.3 Turnstile site key created (used by later changes)
