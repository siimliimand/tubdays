## Why

A customer can only leave the portal to contact a company, so the portal cannot show companies the leads it sends. An
inquiry form emails the request to the company and counts it (docs/02 §2.5).

## What Changes

- A form on the company page: dates, place, product, message and contact details.
- The company gets the inquiry by email and replies to the customer directly; the customer gets a confirmation.
- Inquiries are stored, listed in the admin, counted as `inquiry` referral events and deleted after 12 months.
- Shared pieces for public forms: Turnstile check, rate limit, and a guard so staging never emails real companies.
- Privacy policy text for inquiries and backup retention.

Implements docs/02 §2.5 and §2.8 (inquiry log), docs/05 §5.4. Roadmap phase 1b.

## Capabilities

### New Capabilities
- `inquiry-form`: the public form, delivery by email and its limits.
- `inquiry-admin`: inquiry log, deletion and retention.

### Modified Capabilities

## Impact

- **Owns:** `src/lib/inquiry/`, `src/components/inquiry/`, `src/lib/turnstile/`, `src/components/turnstile/`,
  `src/lib/email/recipient.ts`, `src/app/admin/inquiries/`.
- **Shared, edited in task group 1 only:** `src/lib/db/schema.ts`, `migrations/` (`0001`), `wrangler.jsonc`, types, test
  config, `src/app/rendifirma/[slug]/page.tsx`, `src/app/privaatsus/page.tsx`, `src/components/admin/AdminNav.tsx`.
- **Shared, insert only:** `src/lib/i18n/et.ts` (`inquiry.`), `worker/jobs.ts`.
- **Depends on:** `add-scheduled-backups` task group 1 (job registry). `add-company-claim-and-dashboard` uses the Turnstile
  check and recipient guard from task group 1 here.
- **Cloudflare:** rate limit binding, existing Turnstile widget and Email Service. No new dependencies.
