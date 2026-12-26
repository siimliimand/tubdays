# 2. Phase 0 and Phase 1: Directory and SEO

Goal: list **every hot tub rental company in Estonia** on a fast, search-friendly site, live **before the summer season**.
Phase 1 is split in two: **1a** is the smallest useful launch and **1b** adds self-service for companies once they respond.

---

## 2.1 Phase 0: Groundwork (Dec 2026 – Feb 2027)

- [ ] Choose a brand name and domain (neutral, easy to say in Estonian, works in other countries later; see [09](09-risks-and-open-questions.md))
- [ ] Choose the legal entity that operates the portal (e.g. an OÜ), which is needed for contracts with companies and payments later
- [ ] Set up the Cloudflare account (Workers Paid plan), DNS, and an empty staging deployment ([04](04-technical-architecture.md))
- [ ] Draft the legal pages: terms, privacy policy, ranking explanation (see [05](05-legal-and-compliance.md))
- [ ] Build the company spreadsheet (2.2) and **count the companies**
- [ ] Keyword research: Google Keyword Planner + Search Console (2.6)
- [ ] **Friend's data** (with permission): enquiries per week by month, share that become bookings, what customers ask, which search terms bring visitors, average booking value. This is our best real evidence of demand
- [ ] Interview about 10 companies by phone ([06 §6.2](06-go-to-market.md#interviews))
- [ ] Write down the target numbers for [Gate 0 and Gate 1](README.md#decision-gates)

## 2.2 Finding all companies

Build a **master spreadsheet first**, then import it into the database.

### Sources

| Source | How | Notes |
|--------|-----|-------|
| Google search | "tünni rent", "kümblustünni rent", "tünni rent + <town>", "saunatünni rent", "mullivanni rent", "haagissaun rent" | Manual; go through several result pages for each town |
| Google Maps | Search manually and note company names | **Don't scrape Google Maps**: it's against Google's terms, and Places API data has storage limits, so don't copy Maps data into our database |
| Estonian Business Register (e-Äriregister) open data | Filter by EMTAK activity codes for rental of recreational/household goods (e.g. 77.21, 77.29; **verify codes**) and by keywords in names | Free open data; legal name, registry code, contacts |
| okidoki.ee, osta.ee and other classifieds | Search "tünni rent" | Many sole traders advertise only here |
| Facebook / Instagram | Search pages and groups | Many companies have only a Facebook page |
| Friend's knowledge | List of known competitors | Quick start |
| Tub manufacturers and sellers | Their reference customers | Some sell to rental businesses |

### Fields to collect (spreadsheet columns)

- Name, legal name, registry code (if any), type (OÜ / FIE / unknown)
- Website, Facebook, Instagram, email, phone
- Base location (town/village + approximate coordinates)
- Service area / delivery radius (km) or list of counties
- Products: wood-fired tub, electric tub, jacuzzi, sauna on trailer, combos
- Number of units (if known)
- Prices: weekday/day, weekend, extra days, delivery fee rules, deposit, extras
- Whether the price is public (yes/no)
- Online booking? Which system?
- Source URL(s) and the date collected
- Notes

### Scraping rules

- Collect **facts only**: name, contact, location, prices, product types.
- **Don't copy photos or descriptive text**: they are protected by copyright. Write a short, neutral description ourselves, and companies add their own photos when they claim their page.
- Respect `robots.txt`, keep request rates low and identify the crawler honestly. For tens of companies, a semi-manual process (script plus human checking) is enough.
- Keep `source_url` and `collected_at` for every data point.
- Remove a company quickly if it asks.

## 2.3 Phase 1a: Smallest useful launch (Feb – Mar 2027)

Only what is needed to be indexed before summer and to start measuring:

| In 1a | Not yet (1b or later) |
|-------|------------------------|
| Company pages from the spreadsheet (admin import) | Company accounts and dashboard |
| Town and county pages | Self-service claim flow |
| Search by location: distance and delivery coverage | Inquiry form |
| Map (Leaflet + self-hosted map tiles on R2) | Russian/English versions |
| Tracked clicks: website, phone number reveal, email | Statistics shown to companies |
| Price guide page, ranking explanation, legal pages | Reviews |
| Claiming **by email to us**, updated manually by the admin | Guides/blog beyond a few key articles |
| Cloudflare Web Analytics, Search Console, sitemap, structured data | |

## 2.4 Search and comparison

### Inputs
- **Location**: address autocomplete (Estonian Land Board In-ADS address service, the only external service; see [04](04-technical-architecture.md)), browser geolocation, or choosing a town
- **Date(s)**: used for price display; availability comes in Phase 1.5
- **Filters**: product type (wood-fired / electric / sauna / combo), "can deliver to me", "self pick-up possible"

### Calculation
1. **Distance** from the company base to the customer (straight-line).
2. **Does it deliver there?** Within the service radius or county list.
3. **Price, shown according to data status:**

| Company status | What is shown |
|----------------|---------------|
| Unclaimed, price found publicly | "**alates X €**" (from X €) + "Allikas: ettevõtte koduleht, kontrollitud <date>" (source: company website, checked <date>). **No calculated total**: a wrong total under a company's name damages trust and angers the company |
| Unclaimed, no public price | "Hind küsi ettevõttelt" (ask the company for the price) |
| Claimed, prices confirmed by the company | **Estimated total for your date and address**, with a breakdown (rental + delivery + mandatory extras), labelled "hinnanguline" (estimated) |
| Using the booking system (Phase 2) | **Exact price**, bookable |

This rule also gives companies a clear reason to claim their page.

### Results
- List and map side by side (mobile: list with a map toggle).
- Default sort: **best match** according to the published ranking rules (delivers to you → distance → data verified/complete → [Phase 1.5+] availability known and response rate). The user can switch to sorting by price or by distance.
- Badges: "Andmed kinnitatud" (data verified by company), "Avalikest allikatest" (from public sources), last update date.

## 2.5 Leads and referral tracking

| Action | Implementation |
|--------|----------------|
| Visit website | `/go/<company>?from=<page>` → log the event → 302 redirect with `utm_source=<portal>&utm_medium=referral` |
| Call | "Show phone number" button logs a reveal; `tel:` link |
| Email / Messenger | Tracked link the same way |
| Inquiry form (1b) | Customer fills in date, address, product, contact → portal emails the company (Cloudflare Email Service) → customer gets a confirmation. Company replies directly |

Events are stored without personal data (company, type, page, time).

## 2.6 SEO

- **Keywords to research** (volume to be confirmed): tünni rent, kümblustünni rent, mullivanni rent, saunatünni rent,
  haagissauna rent, mobiilse sauna rent, tünni rent + <town>, tünni rent jaanipäevaks, and Russian ("аренда купели", "аренда чана") and English equivalents.
- **Russian:** Russian speakers are a large share of Estonia's population (especially in Ida-Virumaa and Tallinn). If Phase 0 keyword research shows real Russian search volume, add Russian in 1b **before** English.
- **Technical:** server-rendered pages, clean URLs, `sitemap.xml`, canonical URLs, `hreflang` when other languages are added, fast pages (Cloudflare edge cache), image optimisation (Cloudflare Images).
- **Structured data (schema.org):** `LocalBusiness`, `Offer`/`PriceSpecification`, `areaServed`, `BreadcrumbList`, `FAQPage`; `AggregateRating` when reviews exist.
- **Unique content per town page.** Don't publish thin, near-duplicate pages; each needs real local info: companies serving the area, price range, typical delivery fee, FAQ.
- **Links:** optional "Find us on <portal>" badge for companies; PR in local media with a seasonal price index.
- **Google Search Console + Bing Webmaster Tools** from day one.

### Site structure

| Page | URL (example) | Phase |
|------|---------------|-------|
| Home | `/` | 1a |
| Search results | `/otsi?asukoht=...&kuupaev=...` (`noindex`) | 1a |
| Town / county page | `/tynni-rent/tartu`, `/tynni-rent/saaremaa` | 1a |
| Company page | `/rendifirma/<slug>` | 1a |
| Price guide | `/tynni-rendi-hinnad` | 1a |
| Ranking explanation | `/kuidas-jarjestame` | 1a |
| Legal | `/tingimused`, `/privaatsus` | 1a |
| Product type pages | `/puukyttega-tynn`, `/elektriline-mullivann`, `/haagissaun` | 1b |
| For companies | `/firmadele` | 1b |
| Guides | `/juhend/...` | 1b → ongoing |

**Town pages are the main SEO asset.** Cover the county centres and larger towns
(Tallinn, Tartu, Pärnu, Narva, Kohtla-Järve, Viljandi, Rakvere, Maardu, Kuressaare, Võru, Valga, Haapsalu, Jõhvi,
Paide, Keila, Saue, Põlva, Rapla, Jõgeva, Kärdla), the 15 counties, and holiday areas (Otepää, Saaremaa, Hiiumaa, Lahemaa, the Pärnu coast).
A town page lists every company whose **service area covers** the town, not only those based in it.

## 2.7 Phase 1b: Company self-service (Apr – May 2027)

### Claim your page
1. Company finds its page ("Is this your company?") or receives a personal email or call.
2. Verifies ownership: a code is sent to the email **already listed publicly** for the company, or a manual call-back check.
3. Logs in with a magic link (no password).
4. Edits the page with a guided "completeness" score: photos, description, prices, service area, extras, rules, contacts.
5. Accepts the company terms.
6. Sees statistics: views, clicks, phone reveals, inquiries.

Companies can also ask for their page to be **removed**, or hide prices.

### Other 1b items
- Inquiry form (2.5)
- Monthly "your page statistics" email to claimed companies
- Product type pages, the "For companies" page, first guides
- Russian version, if the keyword research supports it

## 2.8 Admin tools (internal)

Protected with **Cloudflare Access** (only the admin's own login can open it).
- Company CRUD (create, read, update, delete), with import from the spreadsheet (CSV)
- Outreach status per company: not contacted / emailed / called / claimed / declined / removed
- Claim verification queue
- Data freshness report: prices not checked in 90+ days
- Inquiry log and referral statistics

## 2.9 Definition of done

**1a:**
- [ ] All companies found in research are live with name, location, service area, products, contacts
- [ ] Town pages for county centres and main towns, with unique content
- [ ] Search by location with distance, delivery coverage, and price shown according to the rule in 2.4
- [ ] Tracked referrals (website, phone, email)
- [ ] Legal pages + ranking explanation
- [ ] Web Analytics, Search Console, sitemap, structured data; AI crawlers allowed ([07](07-ai-assistants.md))
- [ ] Deployed to Cloudflare production with daily D1 export to R2

**1b:**
- [ ] Self-service claim flow and company dashboard with statistics
- [ ] Inquiry form with email delivery
- [ ] Outreach started to every listed company
