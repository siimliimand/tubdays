# 10. Operations and Budget

Building is only part of the work. Running the portal means ongoing time every week.
This section plans that time and the money.

## 10.1 Recurring work

| Task | How often | Estimated time | Automation |
|------|-----------|----------------|------------|
| Check prices and data of unclaimed companies | Every 90 days per company | ~10 min per company | Freshness report lists what's due; reminder emails to claimed companies to confirm prices |
| Find new companies / remove closed ones | Monthly | 1–2 h | Saved searches; Business Register open data diff |
| Outreach calls and emails | Weekly during 1b | 2–4 h | Outreach status board in admin |
| Claim verifications | When they come in | ~5 min each | Automatic when the code goes to the public email |
| Customer and company support | Daily check | 15–30 min | FAQ pages, clear emails, request expiry automation |
| Content (guides, seasonal pages) | 1–2 per month | 2–4 h each | — |
| Monitoring (errors, email bounces, sync failures) | Daily glance | 5–10 min | Workers Observability alerts, daily summary email from a cron Worker |
| Backups check / restore test | Once per phase | 1 h | Daily automatic export to R2 |

**Estimate:** about **4–8 hours per week** of ongoing work after launch, more during outreach and the pilot.
Review this estimate at each gate.

## 10.2 Support rules

| Who | Problem | Rule |
|-----|---------|------|
| Customer | Company didn't answer the inquiry or request | Automatic: request expires → customer gets alternatives. Manual: we contact the company if it happens repeatedly |
| Customer | Problem with the rental itself (quality, damage, refund) | The contract is with the company: we forward the complaint to the company and record it. Repeated serious complaints → review of the listing according to the published terms |
| Company | Wrong data on its page | Claim the page, or email us; we fix it within 2 working days |
| Company | Wants removal | Removed within 2 working days (unless it has active bookings) |
| Company | Disagrees with ranking/review | Complaint channel (P2B), answer within a set time |
| Anyone | Illegal content | Notice-and-action form (DSA) |

Support contact: `tugi@<domain>` through Cloudflare Email Routing → admin inbox. Target first response: within 1 working day.

## 10.3 Data quality rules

- Every company record shows its **data source** and **last checked date**
- Unclaimed companies: "from" prices only ([02 §2.4](02-phase1-directory-seo.md#24-search-and-comparison))
- Prices not checked for **over 180 days** are hidden and replaced with "ask the company"
- Calendar feeds that fail for over 24 h → availability is hidden and the company is emailed
- Companies that don't answer requests → ranking factor and pause rules ([03 §3.6](03-phase2-booking-system.md#36-rules-for-problem-cases))

## 10.4 Monthly costs

Estimates. Check current Cloudflare pricing before deciding.

| Item | Phase 1 | Phase 2 | Notes |
|------|---------|---------|-------|
| Cloudflare Workers Paid | ~USD 5 | ~USD 5 | Includes generous Workers, D1, KV, Queues, Durable Objects usage. Our traffic should fit within the included amounts at first |
| Email Sending | USD 0 | ~USD 0–2 | 3,000 emails/month included on Workers Paid, then about USD 0.35 per 1,000 (public beta pricing) |
| R2 (photos, tiles, backups) | ~USD 0–1 | ~USD 0–2 | Low storage; no egress fees |
| Cloudflare Images | ~USD 0–5 | ~USD 0–5 | Depends on the number of transformations |
| Domain(s) | ~EUR 10–30 / year | | `.ee` + maybe `.com` |
| In-ADS address API | Free | Free | Public service (check usage terms) |
| Legal review (one-off) | EUR ? | | Terms, privacy, outreach templates: get a quote |
| Small ad tests (optional) | EUR 0–100 before peaks | | Only with a fixed budget, and measured |
| **Total running cost** | **~EUR 10–20 / month** | **~EUR 10–30 / month** | Plus one-off legal costs and the founder's time |

Running costs are very low on Cloudflare. **The real cost is time**: ~4–8 h/week of operations plus development.
Decide how many months (and hours) you're willing to invest before Gate 1, and write it into [09](09-risks-and-open-questions.md).

## 10.5 Revenue (rough, for Phase 3+)

Not a forecast. Use it to check that the model can work once Phase 0 gives real numbers:

```
Monthly portal revenue ≈ portal-originated paid bookings × average booking value × commission %
                        + Pro subscribers × Pro price
                        + gift card margin
```

Fill in after Gate 0 (number of companies, booking values from interviews and the friend's data) and again after Gate 2
(real booking counts). If even optimistic numbers give little revenue for Estonia alone, expansion (Finland) has to be part of the plan from the start.
