## Why

Every feature depends on the app running on Cloudflare Workers with its bindings (D1, R2, KV, Email Service).
vinext and Email Sending are both young products ([docs/04 §4.8](../../../docs/04-technical-architecture.md#48-risks-of-the-cloudflare-only-approach)),
so we prove the whole deployment path on day one, before features are built on top of it.
Roadmap: Phase 0 technical spike → foundation for Phase 1a.

## What Changes

- Convert the Next.js scaffold to build and deploy with **vinext** on Cloudflare Workers
- Add `wrangler.jsonc` with `staging` and `production` environments and bindings: D1 (`--jurisdiction=eu`), R2 (EU), KV, `send_email`
- Add a single `sendEmail()` function (Email Service binding in Workers, console transport locally)
- Add a typed `getEnv()` accessor for bindings and a `/api/health` endpoint that checks every binding
- Base layout: `lang="et"`, translatable string setup (Estonian only at first), Cloudflare Web Analytics snippet
- Deployment via Workers Builds (Git) and `npm run deploy:*` scripts
- A checklist for manual dashboard settings: Cloudflare Access on `/admin`, AI crawler access ([docs/07](../../../docs/07-ai-assistants.md)), email DNS (SPF/DKIM/DMARC)

## Capabilities

### New Capabilities
- `platform-runtime`: how the app is built, configured and deployed on Cloudflare Workers, including environments, bindings and the health check
- `email-sending`: one interface for sending transactional email through Cloudflare Email Service

### Modified Capabilities
<!-- none: no existing specs -->

## Impact

- **Owns (other changes must not edit):** `wrangler.jsonc`, `vite.config.*`, `next.config.*`, `src/app/layout.tsx`, `src/app/api/health/`, `src/lib/env.ts`, `src/lib/email/`, `src/lib/i18n/`, `package.json` scripts
- **Shared touch points:** `package.json` dependencies; root `vitest.config.ts` (converted here to Vitest projects: plain Node for `src/lib/**`, plus `@cloudflare/vitest-pool-workers` for binding tests)
- **Dependencies:** none. Runs in parallel with all other changes
- **Unlocks:** applying D1 migrations remotely (add-company-data-model), serving tiles from R2 (add-estonia-map)
- **Requires the user:** a Cloudflare account on Workers Paid, the domain added to Cloudflare, Email Sending enabled for the domain
