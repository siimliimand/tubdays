## Context

The repository contains a fresh `create-next-app` scaffold (Next.js 16, App Router, Tailwind, TypeScript) plus `leaflet`/`react-leaflet`.
The plan ([docs/04](../../../docs/04-technical-architecture.md)) puts everything on Cloudflare. Cloudflare recommends vinext for new
Next.js apps on Workers. Email Sending is in public beta and requires Workers Paid.

## Goals / Non-Goals

**Goals:**
- A deployable skeleton on Workers with all bindings wired up and verified by `/api/health`
- Safe local development without Cloudflare credentials
- One email interface, ready for later queue-based sending

**Non-Goals:**
- Database schema (add-company-data-model), map tiles (add-estonia-map), queues, workflows, cron jobs (added by later changes)
- Auth and admin UI

## Decisions

1. **vinext over OpenNext.** vinext is Cloudflare's recommended path and produces smaller bundles. *Alternative:* OpenNext, which is more mature for existing apps. Keep it as the fallback: if `vinext init` or deploy fails on a needed feature, switch, and record why here.
   *Outcome (2026-12-14):* vinext 1.4.9 works with the scaffold (Next.js 16.5.1, React 19.3.1; no pin needed, vinext targets Next 16.x). OpenNext was not needed. vinext 1.4.9 defaults to a new `cf` CLI + `cloudflare.config.ts`, which would replace `wrangler.jsonc`, so we ran `vinext init --platform=cloudflare --legacy-wrangler-cloudflare-init` to keep the Wrangler setup this design specifies. `cacheComponents: true` in `next.config.ts` makes vinext require a persistent cache adapter, so `vite.config.ts` uses `kvDataAdapter({ binding: "CACHE", appPrefix: "vinext:" })` on the shared `CACHE` KV namespace.
   Deploy a named environment with `vinext-cloudflare deploy --env <name>` and without `--config dist/server/wrangler.json` (passing that file makes Wrangler append the env suffix twice, giving `portal-staging-staging`).

2. **`wrangler.jsonc` with named environments** (`env.staging`, `env.production`); top-level config is local dev. Resource IDs are committed (they're not secrets); secrets go in `wrangler secret`.
3. **Bindings:** `DB` (D1), `FILES` (R2), `CACHE` (KV), `EMAIL` (send_email). Names are fixed here so parallel changes can code against them.
4. **`getEnv()`** in `src/lib/env.ts` returns typed bindings (types from `wrangler types`) and throws `MissingBindingError` for absent ones.
5. **Email transport selection:** `src/lib/email/index.ts` chooses the transport by environment (`EMAIL` binding present → Cloudflare; otherwise console). Callers never see the transport.
6. **i18n:** a minimal dictionary `src/lib/i18n/et.ts` + `t(key)` helper. No library yet. RU/EN can be added without changing callers.
7. **Vitest projects:** `vitest.config.ts` defines a `unit` project (Node, `src/lib/**/*.test.ts`) and a `workers` project (`@cloudflare/vitest-pool-workers`, `test/workers/**`). Parallel lib changes may have created a minimal root config; this change replaces it and keeps their tests in the `unit` project.

## Risks / Trade-offs

- [vinext lacks a feature we need] → Prove deploy first (task group 1). Keep logic in `src/lib/`; OpenNext fallback.
- [Email Sending beta changes its API] → Only `src/lib/email/cloudflare.ts` touches the binding.
- [The Next.js version in the scaffold is newer than vinext supports] → Pin to the version vinext documents as supported, if necessary.
- [D1 jurisdiction can't be changed later] → Setup docs and tasks create databases only with `--jurisdiction=eu`.

## Migration Plan

New project, so nothing to migrate. Rollback = redeploy the previous Worker version (`wrangler rollback`).

## Open Questions

- ~~Final domain name~~ Decided (2026-12-26): `tubdays.com`, staging on `staging.tubdays.com`, sender `noreply@mail.tubdays.com`.
  The zone is in a different Cloudflare account from the one first used, so the D1, R2 and KV resources were recreated
  there (EU). The old, empty resources and the old `portal-staging` Worker remain in the first account.
