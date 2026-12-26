# Hot Tub Rental Portal: Project Plan

A free, independent portal listing **every hot tub (kümblustünn) rental company in Estonia**.
Customers can find the nearest providers, compare prices, check availability and book. Rental companies get a
**free listing and a free booking calendar** that they can also put on their own website.

The whole system runs on **Cloudflare** (Workers, D1, R2, Email Service, etc.; see [04](04-technical-architecture.md)).

> Status: planning. A blank Next.js scaffold exists in this repository and nothing has been built yet.
> Working name: **"the portal"**. The final brand and domain are still to be decided (see [09](09-risks-and-open-questions.md)).

## Documents

| # | Document | What it covers |
|---|----------|----------------|
| 1 | [Vision and principles](01-vision-and-principles.md) | Why the portal exists, who it serves, rules we don't break |
| 2 | [Phase 1: Directory and SEO](02-phase1-directory-seo.md) | Phase 0 research, finding companies, the smaller first launch (1a) and the follow-up (1b) |
| 3 | [Phase 1.5 and 2: Availability and booking](03-phase2-booking-system.md) | iCal availability test first, then the full booking system |
| 4 | [Technical architecture](04-technical-architecture.md) | Cloudflare-only stack, data model, how double bookings are prevented, APIs |
| 5 | [Legal and compliance](05-legal-and-compliance.md) | GDPR, ranking transparency, reviews, email outreach, terms |
| 6 | [Go-to-market](06-go-to-market.md) | Interviews, outreach, seasonal content, metrics |
| 7 | [AI assistants](07-ai-assistants.md) | Structured data, llms.txt, public API, MCP server on Cloudflare |
| 8 | [Future development](08-future-development.md) | Payments, deposits, gift cards, Pro plan, other countries |
| 9 | [Risks and open questions](09-risks-and-open-questions.md) | What could go wrong, decisions still to make |
| 10 | [Operations and budget](10-operations-and-budget.md) | Ongoing work, support rules, monthly costs |
| 11 | [Implementation changes](11-implementation-changes.md) | OpenSpec changes, what runs in parallel, file ownership |
| 12 | [Writing place texts](12-place-texts.md) | What makes a town or county page text useful |

## Timeline

Planned around the season: the site must be indexed by Google **before the summer peak** (Jaanipäev),
and the booking pilot must **not** start during a peak period.

| When (target) | Phase | Content |
|---------------|-------|---------|
| Dec 2026 – Feb 2027 | **0 Groundwork** | Brand, domain, legal entity, company spreadsheet, ~10 interviews, keyword research, friend's data |
| ⛳ **Gate 0** | | Is there enough supply and demand? (see below) |
| Feb – Mar 2027 | **1a Directory launch** | Company and town pages from the spreadsheet, search with distance, tracked clicks, manual claiming. Estonian only |
| Apr – May 2027 | **1b Directory follow-up** | Self-service claim, company dashboard with statistics, inquiry form, outreach to all companies |
| May – Aug 2027 | Summer season | Measure; fix; content; **no big new features during the peak** |
| ⛳ **Gate 1** | | Do companies respond, and does the portal send them leads? |
| Jun – Jul 2027 | **1.5 iCal availability** | Companies paste their calendar link and the portal shows free/booked. Cheap test of the riskiest assumption |
| Aug – Oct 2027 | **2 Booking system** | Full booking engine, widget, booking link; pilot with several companies **started together** |
| ⛳ **Gate 2** | | Do pilot companies use it every week? |
| Nov 2027 → | Christmas season with the booking system live; reviews | |
| 2028 → | **3–5 Future** | Payments, gift cards, Pro plan, Finland/Latvia/Lithuania ([08](08-future-development.md)) |

Dates are targets for one person working part-time. Adjust them after Phase 0.

## Decision gates

Each gate means checking the results and choosing **continue / change / stop**. Write down the target
numbers **before** the phase starts, so the decision isn't made on hope afterwards.

| Gate | Question | Evidence | If the answer is no |
|------|----------|----------|---------------------|
| **0** | Is the market big enough to be worth it? | Number of companies found, monthly search volume for main keywords, interview answers, friend's enquiry data | Include saunas from the start, start with Finland, or drop the idea |
| **1** | Does the directory create value? | Companies claimed, referral events per month, organic traffic trend after the summer | Improve SEO and outreach before building more; don't start Phase 2 |
| **1.5** | Will companies share availability? | Share of claimed companies that connect their calendar | Rethink the booking system (maybe only a widget for companies' own sites) |
| **2** | Is the booking system really used? | Pilot companies active weekly, bookings by channel, feedback | Fix or simplify before opening it to everyone |

**Current scope:** Estonia only, and everything is free for companies and customers.
Phases 3–5 are planned future development.
