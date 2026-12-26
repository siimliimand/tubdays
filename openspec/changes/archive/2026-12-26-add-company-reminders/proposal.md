## Why

Prices vanish from a page after 180 days and availability after 24 hours without a calendar read, and the company is
told neither. The plan says to remind claimed companies to confirm prices (docs/10 §10.1) and to email them when a
calendar fails (docs/10 §10.3).

## What Changes

- A daily job emails the linked users of a claimed company before its prices are hidden, and once when they are.
- The same job emails them when a linked calendar has not been read for over 24 hours.
- Each event is emailed once.

## Capabilities

### New Capabilities

- `company-reminders`: service emails about a company's own prices and calendars.

### Modified Capabilities

None.

## Impact

- **Phase / docs**: Phase 1b and 1.5, docs/10 §10.1 and §10.3.
- **Owns**: `src/lib/reminders/`.
- **Contract**: migration `0007`, after `add-price-estimates` has added `0006` (it reads `product_rate.confirmed_at`).
- **Shared**: one line in `worker/jobs.ts`, strings under `reminder.` in `et.ts`.
- **Data**: one new table without personal data.
