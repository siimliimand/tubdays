## Why

A failed backup, a stopped cron or a removal request waiting past its deadline is visible only in logs or an admin page
someone has to open. The plan expects a daily summary email from a cron job (docs/10 §10.1).

## What Changes

- Every cron job run is recorded.
- A daily email to the operator lists what needs attention, and a Monday email is sent even when nothing does.

## Capabilities

### New Capabilities

- `operator-summary`: job records and the operator's summary email.

### Modified Capabilities

None.

## Impact

- **Phase / docs**: Phase 1a operations, docs/10 §10.1 and §10.2.
- **Owns**: `src/lib/operator/`, the job runner in `worker/jobs.ts`.
- **Contract**: migration `0008`, run recording and the job's place last in `DAILY_JOBS`.
- **Setup**: an `OPERATOR_EMAIL` secret in each deployed environment (`docs/setup.md`).
- **Data**: one new table; the email holds counts and admin links, no personal data.
