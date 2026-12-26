## Why

Phase 1b is done only when outreach has started to every listed company, and claimed companies should hear what their page
brings them. The admin can track outreach but not send it, and there is no statistics email (docs/02 §2.7, docs/06 §6.3).

## What Changes

- The admin sends a personal email to one unclaimed company at a time, with its page and claim link.
- Every such email has an opt-out link that stops further mail.
- Claimed companies get a monthly statistics email they can turn off.
- Outreach goes from its own subdomain, so a complaint cannot harm other mail.

Implements docs/02 §2.7, docs/05 §5.5, docs/06 §6.3. Roadmap phase 1b.

**Not included:** bulk sending, open or click tracking, reading replies.

## Capabilities

### New Capabilities
- `company-outreach`: one-to-one invitation emails and objection.
- `statistics-email`: the monthly summary and its off switch.

### Modified Capabilities

## Impact

- **Owns:** `src/lib/outreach/`, `src/components/outreach/`, `src/app/admin/outreach/`, `src/app/loobu/`,
  `src/lib/email/` (except `recipient.ts`).
- **Shared, edited in task group 1 only:** `src/lib/db/schema.ts`, `migrations/` (`0005`), `wrangler.jsonc`, types, the
  dashboard and privacy pages.
- **Shared, insert only:** `src/lib/i18n/et.ts` (`outreach.`), `worker/jobs.ts`.
- **Depends on:** `add-company-photos` task group 1 (shared files, migration order). Legal review before real sending.
- **Cloudflare:** Email Sending on a second subdomain and a `LINK_KEY` secret. No new dependencies.
