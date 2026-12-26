# 3. Phase 1.5 and Phase 2: Availability and Booking System

The booking system is the most expensive and riskiest part of the plan. Before building it,
**Phase 1.5** tests the riskiest assumption cheaply: *will companies share their availability with the portal?*

---

## 3.1 Phase 1.5: Availability by calendar link (Jun – Jul 2027)

**How it works:** a claimed company pastes the secret iCal address of its existing Google, Apple or Outlook calendar
(or one calendar per tub) into the dashboard. The portal reads it every 15 minutes and shows
**"Vaba" / "Hõivatud"** (free / booked) for the customer's chosen dates.

- Days of work, not months: a cron Worker, an iCal parser, availability on search results and the company page
- No new habits for companies: they keep their own calendar
- Customers get real availability for those companies right away
- Simple mapping rule: any event in the calendar = that unit is busy on that day (companies can choose "all-day events only" or a keyword filter)
- Companies without a connected calendar show "Saadavus pole teada" (availability not known)

**What we measure** (Gate 1.5): the share of claimed companies that connect a calendar, whether availability stays accurate
(customer and company feedback), and whether "available" results get more clicks.

If companies don't connect calendars even when it's this easy, the full booking system needs a rethink before we build it.

## 3.2 Phase 2: Why build our own booking system

- Open source booking tools are built for appointments (time slots) or hotels, not for multi-day rental of physical units with delivery
- The booking data model is the core of the business
- Some open source licences (e.g. AGPL) would require us to publish our own code changes when we run them as a service
- On Cloudflare we can build it from small pieces (D1, Durable Objects, Workflows, Email Service); see [04](04-technical-architecture.md)

## 3.3 Design rules

1. **Works with existing habits.** iCal import/export from day one; Google two-way sync later.
2. **Simple enough for one person on a phone.** Mobile-first company dashboard.
3. **Three channels, one calendar:** portal, the company's own website (widget/link), and manual entries (phone/Messenger bookings).
4. **Own-channel bookings are the company's.** No competitors shown, no commission, ever.
5. **Request first, instant later.** Start with *booking requests* that the company confirms. Add *instant booking* per company once availability is trusted.
6. **Pilots start together.** Several companies of different types begin the pilot at the same time; the friend's company is one of them, not the first alone.

## 3.4 Core concepts

| Concept | Description |
|---------|-------------|
| **Company** | The rental business |
| **Unit** | A physical item that can be booked: "Tünn #1 (puuküttega, 6 inimest)" |
| **Product** | What the customer chooses: "Puuküttega tünn" (wood-fired tub). Maps to one or more interchangeable units; the system assigns a free unit |
| **Extra** | Firewood, chemicals, LED lights, cover, towels, sauna add-on; free or paid, optional or mandatory |
| **Price rule** | Base price + rules (weekday, weekend, holiday, season, extra day, minimum length) |
| **Delivery zone** | Radius, polygon or county list, with a fee rule (fixed / per km / zones), plus an option for self pick-up |
| **Booking** | Customer, product/unit, start–end, delivery address, extras, price snapshot, status, channel |
| **Block** | Unavailable time not tied to a booking (maintenance, own use, imported calendar event) |
| **Buffer** | Time needed before/after a rental (delivery, cleaning, water change) |

### Rental periods
- Full-day and multi-day bookings (default)
- Delivery and pick-up time windows (e.g. delivery 12:00–18:00, pick-up next day by 12:00)
- Minimum rental length per season or date (e.g. Jaanipäev minimum 2 days)
- All times in `Europe/Tallinn`, with daylight saving changes handled

### Booking statuses
`request` → `confirmed` → `completed`
plus `declined`, `cancelled_by_customer`, `cancelled_by_company`, `expired`.

## 3.5 Booking flow (customer)

1. Choose product, dates and delivery address (or self pick-up) → live availability and **exact price with breakdown**.
2. Choose extras.
3. Enter contact details (name, phone, email), notes; accept the company's rental terms and cancellation policy (standard format).
4. Submit the **booking request** → the dates are **held** for N hours (e.g. 12 h; to be decided).
5. Company confirms or declines → customer notified by email.
6. Reminder before the rental; review request after it.

The steps over time (hold expiry, reminders, review request) run as a **Cloudflare Workflow** per booking.
Payment in Phase 2 happens **outside the portal** (invoice, cash, bank transfer). Online payment comes in Phase 3.

## 3.6 Rules for problem cases

| Situation | Rule |
|-----------|------|
| Company doesn't answer a request | Reminder to the company after a few hours; request **expires** after N hours; customer is notified and shown other available companies |
| Company often doesn't answer | Response rate and median response time are a **published** ranking factor; repeated non-response → notice to the company, then "requests paused" until it responds |
| Company double-books outside the system | Company must cancel through the dashboard with a reason; the customer is notified immediately and shown alternatives; cancellations by the company are counted and published as a reliability factor |
| Imported calendar event overlaps a confirmed portal booking | Neither is overwritten; the conflict is flagged to the company by email and on the dashboard |
| Customer no-show / damage | Between the customer and the company (the contract is theirs); deposits come in Phase 3 |
| Customer complaint about a company | Handled according to [10 §10.2](10-operations-and-budget.md#102-support-rules) |

## 3.7 Company dashboard

- **Calendar view** per unit (week/month), colour by status and channel; drag to create blocks
- **Bookings list**: pending requests on top; confirm/decline with one tap
- **Manual booking entry** for phone and Messenger customers
- **Products, units, prices, extras, delivery zones**: guided setup ("set up in 15 minutes")
- **Rental terms and cancellation policy**: from templates, editable
- **Notifications** settings
- **Statistics**: bookings by channel, occupancy, portal referrals
- **Team**: invite a second user (e.g. spouse, driver)
- **Export** bookings (CSV); delete account and data

## 3.8 Calendar sync

| Method | Direction | Notes |
|--------|-----------|-------|
| **iCal import** | External → portal (as blocks) | Already built in Phase 1.5; cron Worker every 10–15 min |
| **iCal export** (per unit or company) | Portal → any calendar | Secret, revocable URL |
| **Google Calendar API** (two-way) | Both | Best experience, but needs OAuth and Google's verification for calendar scopes, which takes time. **Start the verification early** in Phase 2 |

## 3.9 Using the booking system on the company's own website

| Option | For whom | How |
|--------|----------|-----|
| **Booking link / mini page** | Facebook/Instagram-only companies, link in bio | `book.<domain>/<company>`: company branding, no competitors |
| **JavaScript widget** | Any website | `<script src="https://widget.<domain>/v1.js" data-company="..."></script>`. Renders an iframe that resizes itself (postMessage). Inline or "Book now" button + pop-up |
| **Plain iframe** | Website builders that block scripts | Fixed-height iframe |
| **WordPress plugin** | WordPress sites | Thin wrapper around the widget + shortcode (late Phase 2) |
| **Availability API** | Companies with developers | See [04 §4.6](04-technical-architecture.md#46-public-and-widget-apis) |

Widget: small (< 50 KB), mobile-friendly, ET/RU/EN, accessible, no third-party cookies, configurable colours,
channel tracking. Served from Workers static assets on Cloudflare's edge, so it loads fast everywhere.

## 3.10 Notifications

Phase 2: email via **Cloudflare Email Service** (Workers binding), with templates in ET (+ RU/EN when added):
- To the company: new request, request expiring soon, cancellation, calendar conflict, sync problem
- To the customer: request received, confirmed, declined, expired (with alternatives), reminder, cancelled

SMS is planned for the Pro plan ([08](08-future-development.md)).

## 3.11 Reviews (right after the pilot is stable)

Reviews are moved forward from "later": they protect us from copycats and help SEO.
- Only customers with a **completed booking** through the system can review (verified, as required by EU rules; see [05](05-legal-and-compliance.md))
- Rating + text; the company can reply; no hiding of negative reviews; reporting and moderation process

## 3.12 Pilot programme (Aug – Oct 2027)

1. **About six companies starting at the same time**, of different types: sole traders (FIE) with 1–2 tubs, a larger company with several units, a company with saunas, and the friend's company as one of them
2. Weekly feedback calls for 6–8 weeks
3. Open to everyone after the pilot runs reliably, **before the Christmas season** but not during it

## 3.13 Definition of done

**Phase 1.5:**
- [ ] Companies can connect an iCal link; availability is shown on search results and company pages
- [ ] Measurement for Gate 1.5 in place

**Phase 2:**
- [ ] Companies can set up units, products, prices, extras, delivery zones, buffers and terms without help
- [ ] Booking requests from the portal, the booking link and the widget
- [ ] Company dashboard (mobile-friendly)
- [ ] iCal import and export; Google verification started
- [ ] Email notifications for every status change; Workflows for hold expiry and reminders
- [ ] Rules for problem cases (3.6) implemented and published
- [ ] Data processing agreement (DPA) in the company terms ([05](05-legal-and-compliance.md))
- [ ] Pilot companies using it for real bookings
