# 8. Future Development (after the free Estonian launch)

These are **not in the current scope**. They're described here so that today's decisions
(data model, API, terms) leave room for them.

Rule from the [principles](01-vision-and-principles.md): **the basic listing and calendar stay free.** Revenue comes from optional extras.

---

## Phase 3: Online payments and deposits

Probably the best revenue opportunity: companies want it (no-shows, chasing deposits), and income grows with bookings.

- **Online prepayment** (full or partial) with Baltic/Nordic payment methods: bank links and cards.
  Candidate providers: Montonio, Maksekeskus (MakeCommerce), EveryPay, Stripe (Connect for paying out to companies).
  **Compare fees, payouts to companies, marketplace support, and how well they work with Workers** (REST APIs + webhooks; avoid Node-only SDKs).
- **Damage deposit:** card authorisation (hold) close to the rental date, released or captured after return.
  Card holds expire after a limited number of days, so schedule them with **Workflows** shortly before the rental.
- **Revenue:** a fee per paid booking and/or **a commission only on bookings that come from the portal**, while bookings through the company's own widget stay commission-free.
- Cancellations and refunds automated by the company's cancellation policy.
- Invoices/receipts in the company's name.
- Legal: money flows through a licensed provider; we never hold customer money ourselves.

## Phase 4a: Portal-wide gift cards

- A gift card bought on the portal, **usable at any participating company**; works well for Christmas, birthdays and Valentine's Day.
- The portal receives money upfront and pays the company when the card is used.
- Revenue: margin or fee, and some cards are never used (check the rules on voucher validity and unused balances **(verify)**).
- Companies can also sell their own branded gift cards (Pro).

## Phase 4b: Pro plan for companies (monthly fee)

The free plan keeps: listing, page, statistics, calendar, booking requests, widget/link, iCal sync, email notifications.
Pro candidates (prioritise from the [interviews](06-go-to-market.md#interviews)):

| Feature | Value |
|---------|-------|
| SMS notifications and reminders | Fewer no-shows (SMS through a provider's API called from Workers) |
| Delivery planning | Day route for deliveries and pick-ups, driver view on phone |
| Accounting integrations | Merit Aktiva, SmartAccounts, etc.; e-invoices (e-arve) for business customers |
| Digital rental contracts + signing | Smart-ID / Mobiil-ID signing via a signing service |
| Damage reports | Photos (R2) at delivery and pick-up, linked to the deposit |
| Multiple staff, more units | Larger companies |
| Branding | Remove portal branding, custom domain for the booking page (Cloudflare for SaaS custom hostnames) |
| Advanced statistics | Occupancy, revenue, seasonality, comparison with the regional average (anonymised) |
| Own gift cards, discount codes, dynamic pricing | |
| Instant booking + unit assignment rules | |

Free-plan limits (e.g. number of units, SMS) steer heavier users to Pro, while a small company's everyday use stays free.

## Phase 4c: Other revenue

- **Featured placement**, clearly labelled, at most one per page, and described in the ranking rules
- **Advertising/partners aimed at operators:** tub manufacturers, chemical and firewood suppliers, insurers
- **Buyer leads:** people wanting to *buy* a tub → affiliate deals with manufacturers and sellers
- **Market reports:** anonymised, aggregated data only

## Phase 5: Expansion

### Categories (can start earlier in Estonia if Gate 0 shows a small market)
Mobile saunas (haagissaun), floating saunas (parvesaun), tub + sauna combos, event packages: same booking logic, roughly double the market.

### Countries
Expand only after Estonia passes Gate 2.

| Country | Search terms (verify with keyword research) | Notes |
|---------|---------------------------------------------|-------|
| **Finland** | palju vuokraus, kylpytynnyri vuokraus, vuokrapalju, saunalautta vuokraus | Probably the largest market; existing rental software (e.g. Rentle) competes |
| **Latvia** | kubla noma, pirts noma | |
| **Lithuania** | kubilo nuoma, pirties nuoma | |
| Later | Sweden, Norway, Poland, etc. | |

Each new country needs: native-language content and town pages, a local address/geocoding source (In-ADS is Estonia-only),
map tiles for that country (another PMTiles extract on R2), local payment methods, local legal review, local outreach and support.
EUR is used in all four countries.

### Prepare now
- `country` field on companies, places and settings; translatable text; terms per country
- Geocoding behind an interface (one provider per country)
- Domain strategy decided before launch: one `.com` with `/ee/`, `/fi/`, `/lv/`, `/lt/`, **or** country domains (Cloudflare handles both)
