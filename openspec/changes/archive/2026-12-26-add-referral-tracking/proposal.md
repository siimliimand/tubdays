## Why

Gate 1 asks whether the portal sends companies leads, so clicks must be counted from the first day, without personal data
([docs/02 §2.5](../../../docs/02-phase1-directory-seo.md#25-leads-and-referral-tracking), [docs/05 §5.4](../../../docs/05-legal-and-compliance.md#54-gdpr-and-privacy)).

## What Changes

- `/go/<company>` tracked redirect for website, Facebook, Instagram and email
- "Show phone number" that records a reveal, and a company page view counter
- `ContactActions` and `TrackView` components used by the company page

## Capabilities

### New Capabilities
- `referral-tracking`: counted contact actions and page views

### Modified Capabilities
<!-- none -->

## Impact

- **Phase:** 1a
- **Owns:** `src/app/go/**`, `src/app/api/companies/**`, `src/lib/referral/**`, `src/components/contact/**`, `test/workers/referral*.test.ts`
- **Shared touch points:** `src/lib/i18n/et.ts` (keys prefixed `contact.` only)
- **Parallel with:** add-directory-pages, add-location-search, add-admin-import-ui
- **Publishes (task group 1):** component stubs, used by add-directory-pages
- **Dependencies:** none. The `referral_event` table and `recordReferralEvent` exist. Statistics screens are in add-admin-import-ui
