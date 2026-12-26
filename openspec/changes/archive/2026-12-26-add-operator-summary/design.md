## Context

`runDailyJobs` catches each job's error and only logs it. The calendar job runs 96 times a day.

## Goals / Non-Goals

**Goals:** one daily glance replaces checking logs and admin pages.

**Non-Goals:** errors of page requests (Workers Observability), alerting within minutes, a dashboard.

## Decisions

- **Job records.** `job_run(name, day, runs, failures, last_error, last_run_at)`, one row per job and Tallinn day,
  updated by the runner. `last_error` is the error's name only. A failed record never fails a job. Rows are deleted
  after 90 days. Migration `0008`.
- **Last in line.** `operator-summary` stays the last entry of `DAILY_JOBS`; other changes add theirs above it.
- **Attention items:**
  - a job that failed since yesterday, or an expected job with no run for 26 hours;
  - a pending manual claim or removal request, with its age (removal is promised within 2 working days, docs/10);
  - inquiries that failed to send in the last 24 hours;
  - calendar feeds not read for over 24 hours.
- **Monday** adds counts of the week: new inquiries, new claims, prices due for a check or hidden. It is sent even
  when empty, so silence means the cron or the mail is broken.
- **Recipient** is the `OPERATOR_EMAIL` secret through `deliveryAddress`; without it the job does nothing and logs
  that once per run. The address is not committed.
- **Content.** Counts, job names and `/admin` links, which sit behind Access. No company, customer or user names.

## Risks / Trade-offs

- [The cron itself stops] → no Monday mail is the signal; nothing inside the Worker can report it.
- [A job catches its own errors, so its run looks fine] → feeds and inquiries are read from their own tables.
