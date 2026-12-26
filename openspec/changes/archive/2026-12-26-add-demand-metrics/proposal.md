## Why

The gates depend on numbers the portal does not collect: searches with a date (docs/06 §6.6) and whether results shown
as free get more clicks (docs/03 §3.1). Without them Gate 1.5 cannot be judged.

## What Changes

- Anonymous daily counters of searches, and of results shown and clicked by availability.
- A daily snapshot of companies listed, claimed, with confirmed prices and with a working calendar.
- An admin page showing the last 12 weeks.

## Capabilities

### New Capabilities

- `demand-metrics`: aggregated counters and the gate report.

### Modified Capabilities

None. Referral events stay as they are.

## Impact

- **Phase / docs**: Phase 1.5, docs/03 §3.1 and §3.13, docs/06 §6.6.
- **Owns**: `src/lib/metrics/`, `src/components/metrics/`, `src/app/api/metrics/`, `src/app/admin/metrics/`.
- **Contract (last of this wave)**: migration `0009`, a rate limit binding, the admin link and two stubs.
- **Data**: aggregated counts only; no company, place, date searched, address or identifier.
