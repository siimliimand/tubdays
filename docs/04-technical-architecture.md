# 4. Technical Architecture (Cloudflare only)

Everything runs on **Cloudflare**: hosting, database, files, email, background jobs, security, analytics.
The only outside service is the Estonian Land Board's **In-ADS** address search API, an official public data service that we call, not host.

## 4.1 Services used

| Need | Cloudflare product | Notes |
|------|-------------------|-------|
| Web app (portal, dashboard, admin, API) | **Workers** (+ static assets) | Server-rendered pages at the edge |
| Main database | **D1** (SQLite) | Created with **`--jurisdiction=eu`**, which can't be changed later, so set it at creation |
| Booking coordination (optional) | **Durable Objects** (SQLite storage) | One object per company, if we need strictly ordered booking handling (see 4.5) |
| Photos, backups, map tiles | **R2** | EU jurisdiction bucket |
| Image resizing | **Cloudflare Images** (transformations) | Company photos in the right size and format |
| Cache | **KV** + edge cache | Town/company pages, search data, rendered widget config |
| Transactional email | **Email Service – Email Sending** (Workers `send_email` binding) | Public beta as of Apr 2026; needs Workers Paid. Notifications, magic links, claim codes |
| Receiving email | **Email Routing** (+ Email Workers) | `info@`, `firmad@` forwarded to the admin; later, parse replies |
| Scheduled jobs | **Cron Triggers** | iCal polling every 15 min, data freshness report, daily backup export |
| Queues / retries | **Queues** | Sending email with retries, iCal sync jobs, referral event writes |
| Multi-step processes | **Workflows** | Per booking: hold expiry → reminders → review request (sleep until a date) |
| Bot protection | **Turnstile** | Inquiry and booking forms, claim requests |
| Rate limiting | **Rate Limiting binding** / WAF rules | Public API, forms |
| Admin login | **Cloudflare Access** (Zero Trust, free tier) | Protects `/admin` |
| Analytics | **Web Analytics** (cookieless) | No cookie banner needed for analytics |
| Logs / errors | **Workers Logs** + Observability | Errors and alerts |
| DNS, TLS, CDN | Cloudflare DNS | Domain registered with an Estonian registrar if Cloudflare Registrar doesn't support `.ee` (**verify**) |
| AI / MCP server | **Agents SDK** (`McpAgent` on Durable Objects) | Layer 4 in [07](07-ai-assistants.md) |
| Deploy | **Wrangler** + Workers Builds (Git) | Separate `staging` and `production` environments; preview URLs for each branch |

**Plan:** Workers Paid (from USD 5/month), which is needed for Email Sending and gives enough limits for everything else. Costs: [10 §10.4](10-operations-and-budget.md#104-monthly-costs).

## 4.2 Framework

| Option | Status | Recommendation |
|--------|--------|----------------|
| **Next.js via vinext** (Cloudflare's Vite-based reimplementation of the Next.js API, made for Workers) | Cloudflare's recommended path for new Next.js apps on Workers; still young | **Use this**: keeps the Next.js App Router code style of the existing scaffold, deploys natively to Workers, smaller bundles |
| Next.js via the OpenNext Cloudflare adapter | Mature path for existing apps; some Next.js features not supported | Fallback if vinext lacks something we need |

Practical rules:
- Run `vinext init` on the scaffold before writing features, and confirm that deploy to Workers works on day one.
- Use only well-supported Next.js features (App Router, server components, route handlers, metadata API). Avoid features listed as unsupported by vinext/OpenNext (e.g. Node.js middleware).
- Keep **business logic framework-free** (`src/lib/`), so changing framework would mean rewriting only the UI layer.
- Workers have **CPU time and bundle size limits**: keep server bundles lean, and avoid heavy Node-only libraries (check `nodejs_compat` support before adding a dependency).

## 4.3 Libraries

| Need | Choice |
|------|--------|
| Language | TypeScript |
| Styling | Tailwind CSS (in scaffold) |
| ORM / migrations | **Drizzle** (first-class D1 support) + `wrangler d1 migrations` |
| Auth | **Better Auth** (or a small magic-link implementation) on D1, emails via Email Service |
| Maps | **Leaflet** + **Protomaps PMTiles** file for Estonia hosted on **R2** and served through a Worker, so no external tile provider is needed. Use OpenStreetMap data, with attribution |
| Address search | In-ADS API called from a Worker (cached in KV) |
| iCal | A small, Workers-compatible ICS parser/generator (check before choosing) |
| Validation | Zod |
| Tests | Vitest with `@cloudflare/vitest-pool-workers` (tests run in the Workers runtime), Playwright for end-to-end |

## 4.4 Application structure

```
src/
  app/
    (public)/          portal pages: home, search, town, company, guides, legal
    (company)/         company dashboard (auth)
    admin/             internal admin (Cloudflare Access)
    book/[company]/    standalone booking page (no competitors, company branding)
    embed/[company]/   iframe target for the widget
    go/[company]/      tracked redirect
    api/v1/            public API, widget API
  lib/                 framework-free business logic
    db/                Drizzle schema, queries
    pricing/           price engine (pure functions, heavily tested)
    availability/      availability + conflict logic (pure functions, heavily tested)
    geo/               distance (haversine), delivery zone checks, In-ADS client
    ical/              import/export
    email/             templates (et/ru/en) + Email Service sending
    seo/               structured data, sitemap, llms.txt generation
  workers/             cron handlers, queue consumers, workflows, durable objects, MCP agent
  widget/              separate small bundle for v1.js
migrations/            D1 SQL migrations
docs/                  this plan
wrangler.jsonc         bindings: D1, R2, KV, Queues, Workflows, send_email, rate limits, crons
```

The **pricing** and **availability** engines are the core. Keep them as pure functions with extensive tests:
weekends, holidays, multi-day bookings, buffers, the `Europe/Tallinn` time zone, daylight saving changes, overlapping blocks.

## 4.5 Data model and preventing double booking

D1 is SQLite, so there is no PostGIS and there are no Postgres exclusion constraints. This is not a problem at our size:

- **Geo:** a few hundred companies at most. Filter with a bounding-box query on lat/lng columns, then calculate haversine distance in the Worker. Service-area polygons are stored as GeoJSON and checked in code.
- **Double booking:** D1 processes writes to one database one at a time. Insert a booking with a **single conditional statement**
  (`INSERT ... SELECT ... WHERE NOT EXISTS (overlapping active booking or block for this unit, including buffers)`)
  and check that a row was inserted. Also wrap related writes in `batch()`, which runs them as one transaction.
- If we later need holds with live countdowns or more complex unit assignment, move booking writes for each company
  into a **Durable Object** (one per company). It handles requests one at a time, which makes overlaps impossible by design.

### Tables (first version)

```
company            id, slug, name, legal_name, registry_code, type, description, website, email, phone,
                   facebook, instagram, lat, lng, address, status(unclaimed/claimed/hidden/removed),
                   data_source(public/company), price_status(none/public_from/confirmed/bookable),
                   verified_at, last_checked_at, response_rate, created_at, updated_at
company_user       company_id, user_id, role(owner/staff)
user               id, email, name, locale, created_at          (+ Better Auth session tables)

service_area       company_id, type(radius/polygon/county), radius_km, geojson, county_codes
delivery_rule      company_id, type(free/fixed/per_km/zones), params_json, self_pickup
product            id, company_id, type, name, capacity_persons, description, active
product_photo      id, product_id/company_id, r2_key, sort
unit               id, product_id, name, active
extra              id, company_id, name, price_type, price, mandatory
price_rule         id, product_id, kind, valid_from, valid_to, days_of_week, amount, params_json
buffer_rule        product_id, before_hours, after_hours

booking            id, company_id, product_id, unit_id, channel(portal/widget/link/manual/api/ai), status,
                   start_at, end_at, block_start, block_end (incl. buffers), delivery_address, lat, lng,
                   self_pickup, customer_name, customer_email, customer_phone, notes,
                   price_snapshot_json, terms_snapshot_json, created_at, expires_at, workflow_id
booking_extra      booking_id, extra_id, quantity, price
block              id, unit_id, start_at, end_at, source(manual/ical/google), external_uid, note
calendar_feed      id, company_id, unit_id, direction(import/export), url_or_token, last_synced_at, last_error

inquiry            id, company_id, date_from, date_to, location, product_type, message, contact_json, created_at
referral_event     id, company_id, type(view/website_click/phone_reveal/email_click/inquiry/booking_request),
                   page, channel, created_at                     (no personal data)
review             id, booking_id, company_id, rating, text, reply, status, created_at
outreach           company_id, status, last_contact_at, channel, notes
claim_request      company_id, user_id, method, code_hash, status, created_at
place              id, slug, name, type(town/county/area), lat, lng, geojson, content_md
```

Indexes: `booking(unit_id, block_start, block_end)`, `block(unit_id, start_at, end_at)`, `company(lat, lng)`,
`referral_event(company_id, created_at)`.

If referral events grow large, move them to **Workers Analytics Engine** and keep only daily totals in D1.

## 4.6 Public and widget APIs

- `GET /api/v1/companies?near=lat,lng&date=...&type=...` (search)
- `GET /api/v1/companies/{slug}` (profile, products, price rules in readable form)
- `GET /api/v1/companies/{slug}/availability?product=...&from=...&to=...`
- `POST /api/v1/quotes` (exact price for product + dates + address + extras)
- `POST /api/v1/booking-requests` (Turnstile or API key; rate-limited)

The same API serves the portal, the widget, the MCP server ([07](07-ai-assistants.md)) and company integrations.
Versioned (`/v1/`), documented with OpenAPI. CORS open for read endpoints; the widget runs inside our own iframe.

## 4.7 Environments, backups, security

- **Environments:** `staging` and `production` in `wrangler.jsonc`, each with its own D1/R2/KV; preview deployments per branch.
- **Backups:** D1 Time Travel (point-in-time restore) **plus** a daily cron export to an R2 bucket kept for 90 days. Test a restore once per phase.
- **Data location:** D1 and R2 in the **EU jurisdiction**; Durable Objects with an EU jurisdiction where used. Check where logs go ([05](05-legal-and-compliance.md)).
- **Access:** roles admin / company owner / company staff; Cloudflare Access for `/admin`.
- **Secrets:** `wrangler secret`; secret, revocable tokens for iCal export URLs and API keys.
- **Audit log** for company profile changes and booking status changes.
- **Accessibility:** WCAG 2.1 AA for public pages and the widget.
- **i18n:** all strings translatable from the start; launch in Estonian.
- **Email deliverability:** SPF, DKIM, DMARC on the sending domain (Email Service sets these up); a separate subdomain for transactional mail (e.g. `mail.<domain>`).

## 4.8 Risks of the Cloudflare-only approach

| Risk | Mitigation |
|------|------------|
| vinext is new and may lack a feature | Prove the deploy on day one; keep logic in `lib/`; OpenNext as fallback |
| Email Sending is in beta | Keep sending behind one `sendEmail()` function so the provider can be swapped; monitor bounces |
| Lock-in to Cloudflare | Standard SQL (SQLite) and S3-compatible R2 make export easy; business logic doesn't depend on Cloudflare |
| Workers CPU/bundle limits | Lean dependencies; heavy jobs in Queues/Workflows |
