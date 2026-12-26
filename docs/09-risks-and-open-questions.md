# 9. Risks and Open Questions

## 9.1 Risks

| Risk | Impact | Mitigation |
|------|--------|------------|
| **Market is small** | Limited revenue potential | Gate 0 with honest numbers; low Cloudflare costs; saunas; Finland/Baltics later |
| **Companies don't claim pages / don't connect calendars** | Portal stays a static directory | Statistics emails; phone onboarding; Phase 1.5 tests this cheaply before Phase 2 is built |
| **Perceived as biased** (friend's company) | Companies refuse to take part | Independent ownership, public ranking rules, pilots start together, no hidden ads |
| **Wrong prices / availability** | Customers and companies lose trust | Only "from" prices for unclaimed pages; source and date shown; freshness reports |
| **Companies don't answer requests** | Customers are let down | Expiring requests, alternatives shown, response rate as a published ranking factor ([03 §3.6](03-phase2-booking-system.md#36-rules-for-problem-cases)) |
| **Customers bypass tracking** | Value of referrals is invisible | Track phone reveals; booking flow faster than calling |
| **Building during the season** | Bugs at the worst moment | Timeline avoids launches during summer and Christmas peaks |
| **Ongoing work underestimated** | Founder burns out, data goes stale | [Operations plan](10-operations-and-budget.md) with hours per week; automation |
| **vinext / Email Sending are young products** | Missing features, bugs | Deploy on day one; framework-free business logic; OpenNext fallback; `sendEmail()` behind one interface |
| **Cloudflare blocks AI crawlers by default** | Portal invisible to AI assistants | Configure AI Crawl Control at launch ([07](07-ai-assistants.md)) |
| **Google Calendar API verification delays** | Two-way sync arrives late | iCal first (already in Phase 1.5); start verification early |
| **Legal issues** (outreach email, GDPR, P2B, DSA) | Complaints, fines | Lawyer review before launch; personal outreach; DPA; EU data location |
| **Solo founder capacity** | Slow progress | Small phases, decision gates, smallest version first |

## 9.2 Open questions

### Business
- [ ] Brand name and domain (works in ET and later FI/LV/LT; trademark and domain check; registrar for `.ee` if Cloudflare Registrar doesn't support it)
- [ ] Legal entity (new OÜ or existing?)
- [ ] Written arrangement with the friend (pilot company; anything else?), kept separate from ranking
- [ ] Budget and how many months to fund the project before Gate 1 ([10 §10.4](10-operations-and-budget.md#104-monthly-costs))
- [ ] Saunas from day one or later? (decide at Gate 0)
- [ ] Target numbers for each gate

### Product
- [ ] Russian in 1b? (decide from keyword research)
- [ ] How long a pending request holds the dates (12 h? 24 h?)
- [ ] Customer accounts? (Recommendation: no; email confirmation is enough)
- [ ] Instant booking for some companies in Phase 2?

### Technical
- [ ] Confirm the vinext deploy of the scaffold works on Workers (first technical task)
- [ ] Better Auth vs a small custom magic-link solution
- [ ] Map: Protomaps PMTiles on R2 (recommended); check map style and attribution
- [ ] iCal library that works in Workers

## 9.3 Next steps

1. Decide brand, domain and legal entity; create the Cloudflare account (Workers Paid)
2. Technical spike: scaffold → vinext → deploy "hello world" with D1 (EU), R2, Email Sending to staging
3. Company spreadsheet ([02 §2.2](02-phase1-directory-seo.md#22-finding-all-companies)), friend's data, keyword research
4. About 10 interviews ([06 §6.2](06-go-to-market.md#interviews))
5. Gate 0 decision → Phase 1a development
