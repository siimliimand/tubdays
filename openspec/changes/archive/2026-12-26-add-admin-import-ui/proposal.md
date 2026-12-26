## Why

The founder has to load research data, fix company details, honour removal requests and track outreach without running
scripts ([docs/02 §2.8](../../../docs/02-phase1-directory-seo.md#28-admin-tools-internal)). In 1a companies claim their page by
email and the admin updates it by hand (§2.3).

## What Changes

- Admin pages behind Cloudflare Access: company list and editing, CSV import with preview, outreach, data freshness and referral counts
- One `requireAdmin()` check used by every admin page and action

## Capabilities

### New Capabilities
- `admin-access`: who may use the admin
- `admin-companies`: viewing and editing companies and outreach
- `admin-import`: CSV upload with preview
- `admin-reports`: stale prices and referral counts

### Modified Capabilities
<!-- none -->

## Impact

- **Phase:** 1a
- **Owns:** `src/app/admin/**`, `src/lib/admin/**`, `src/components/admin/**`, `test/workers/admin*.test.ts`
- **Shared touch points:** `src/lib/i18n/et.ts` (keys prefixed `admin.` only). `src/lib/db/**` is reused unchanged
- **Parallel with:** add-directory-pages, add-location-search, add-referral-tracking
- **Consumes:** only `DIRECTORY_CACHE_TAG` from the [directory contract](../add-directory-pages/design.md#contract)
- **Not included:** claim verification queue and inquiry log (1b)
