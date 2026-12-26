## Why

Companies can only correct their page by emailing us, so data goes stale and the admin does all the work. Phase 1b lets a
company prove it owns its page, keep it up to date and see what the portal sends it (docs/02 §2.7).

## What Changes

- Claim a page with a code sent to the email already listed for the company, or ask for a manual check.
- Passwordless login by emailed link.
- A mobile dashboard: description, contacts, products, "from" prices, service area, delivery, hiding prices, asking for
  removal, a completeness score and view and click counts.
- Company terms that must be accepted, an admin queue for manual claims and removal requests, and a change history.
- Company-supplied prices are labelled as such.

Implements docs/02 §2.7 and §2.8 (claim queue), docs/05 §5.2 and §5.4. Roadmap phase 1b.

**Not included:** photos, date-dependent price rules and estimated totals, monthly statistics email, changing the map
location, extra users per company.

## Capabilities

### New Capabilities
- `company-claim`: proving ownership, automatically or by the admin.
- `company-accounts`: emailed login links, sessions and access to a company.
- `company-dashboard`: editing, price labelling, removal requests and statistics.

### Modified Capabilities
- `directory-pages`: the company page links to claiming instead of asking for an email.

## Impact

- **Owns:** `src/lib/account/`, `src/components/account/`, `src/app/{sisene,minu,noua,firmade-tingimused}/`,
  `src/app/admin/claims/`, `src/components/company/PriceText.tsx`.
- **Shared, edited in task group 1 only:** `src/lib/db/schema.ts`, `migrations/` (`0002`), `wrangler.jsonc`, types, test
  config, `src/app/rendifirma/[slug]/page.tsx`, `src/app/privaatsus/page.tsx`, `src/components/admin/AdminNav.tsx`.
- **Shared, insert only:** `src/lib/i18n/et.ts` (`account.`), `worker/jobs.ts`.
- **Uses without editing:** `src/lib/admin/{forms,companies,queries,auth}.ts`, the address and directory libraries.
- **Depends on:** task group 1 of `add-scheduled-backups` (job registry) and of `add-inquiry-form` (Turnstile, recipient
  guard, migration order).
- **Cloudflare:** rate limit binding, Email Service, Turnstile. No auth library or other new dependency.
