## Context

`fetchFeed` and `parseBusyIntervals` (`src/lib/ical`) handle unsafe URLs, size and recurrence limits and report warnings.
`worker/index.ts` runs `DAILY_JOBS` for any cron, so a second trigger needs dispatch. Products have no units.

## Goals / Non-Goals

**Goals:** never show "free" when the data can't support it; no new habits for companies.

**Non-Goals:** see the proposal's "Not included".

## Contract

```ts
type Availability = "free" | "booked" | "unknown";
// DirectoryCompany gains `availabilityKnown: boolean` (false until the sync exists)
// CompanyCard gains `availability?: Availability`, shown with <AvailabilityLabel value={...} />
// worker/jobs.ts gains FREQUENT_JOBS: DailyJob[], run by the `*/15 * * * *` cron
```

```tsx
<AvailabilitySection slug={string} />  // company page; stub renders nothing
<CalendarLink slug={string} />         // /minu/<slug>; stub renders nothing
<CalendarPrivacy />                    // /privaatsus; stub renders nothing
```

## Decisions

1. **One feed is one unit.** A company is *free* for a date range if at least one feed is free, *booked* if every feed is
   busy, otherwise *unknown*. The dashboard says to use a separate calendar per tub. A feed may name a product type, so the
   type filter looks at matching and untyped feeds.
2. **Trust:** a feed counts only if it synced successfully in the last 24 hours. A feed with warnings can show busy but
   never free. Dates outside the synced year are unknown.
3. **Tables:** `calendar_feed` (company, encrypted URL, label, product type, filters, cache headers, last success and
   attempt, error code, warning flag) and `busy_interval` (feed, start, end). Titles are never stored.
4. **The URL is a secret:** AES-GCM with `FEED_KEY` (Web Crypto), so database exports don't expose calendars. It is never
   logged and only its host is shown again.
5. **Sync:** up to 20 feeds per run, least recently attempted first, so each is read every 15 minutes while there are at
   most 20. A new or edited feed is read at once. A successful read replaces the feed's intervals in one `batch()`; a failed
   one keeps them.
6. **Ranking:** availability known comes after completeness and before the slug. It does not depend on being free.
7. **Dates** are `kuupaev` and `kuni` in the search URL, inclusive Europe/Tallinn days. Availability is queried per request,
   outside the hour-long directory cache.

## Risks / Trade-offs

- [One calendar for several tubs shows "booked" too often] → Explain at setup; Gate 1.5 feedback decides on unit counts.
- [Calendar services update feeds hours late] → Show when it was last read and tell visitors to confirm with the company.
- [20 feeds with heavy rules exceed the cron CPU limit] → Check the current limit, and stop a run early when it is near.
- [`FEED_KEY` lost or changed] → Feeds become unreadable and companies paste them again; keep a copy outside Cloudflare.
