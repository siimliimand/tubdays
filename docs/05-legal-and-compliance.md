# 5. Legal and Compliance

> This is a checklist for planning, not legal advice. Have an Estonian lawyer review the terms, the privacy
> policy and the outreach approach before launch. Items marked **(verify)** must be confirmed.

## 5.1 Operator

- Run the portal through a **legal entity** (e.g. an OÜ) owned by the founder, not by any rental company.
- The friend's company is a **customer like any other**. Write down any arrangement with the friend and keep it separate from ranking. Paid placement, if it ever exists, is labelled as advertising.

## 5.2 Ranking transparency (EU P2B Regulation 2019/1150)

The portal is an online intermediation service for businesses, so:
- **Publish the main ranking parameters** and their relative importance (`/kuidas-jarjestame`):
  delivers to the location, distance, data verified/complete, and later availability known, response rate, reliability (cancellations by the company) and reviews.
- Describe any paid placement (none in the free phase).
- Company terms must be clear, available before sign-up, and changed only with advance notice.
- Provide a **complaint handling** channel for companies.
- Explain when and why a listing can be restricted or removed (e.g. paused booking requests after repeated non-response).

The consumer side (Omnibus Directive, implemented in Estonian consumer law) also requires telling consumers how results are ranked and clearly marking paid placements.

## 5.3 Reviews

- Tell users **whether and how reviews are verified** (Omnibus requirement): only customers with a completed booking can review.
- Don't hide negative reviews; give companies a right to reply.
- Fake or bought reviews are banned; have a moderation and reporting process.

## 5.4 GDPR and privacy

| Data | Our role | Notes |
|------|----------|-------|
| Portal visitors, inquiries via the portal | **Controller** | Privacy policy; data minimisation; retention periods |
| Bookings made in a company's calendar/widget | **Processor** for the company | **Data Processing Agreement (DPA)** in the company terms. We **don't use** these customers' data for our own marketing |
| Company users (accounts) | Controller | |
| Public company data (collected) | Controller | Legitimate interest; sole traders' (FIE) data is personal data, so inform them and allow objection and removal |

### Cloudflare as subprocessor
- Cloudflare is our main **subprocessor** (hosting, database, storage, email). Sign/accept Cloudflare's DPA and list it in the privacy policy.
- Cloudflare is a US company: data transfers rely on Cloudflare's DPA with Standard Contractual Clauses and the EU–US Data Privacy Framework **(verify the current status)**.
- Keep data **at rest in the EU**: D1 and R2 with `eu` jurisdiction; Durable Objects with EU jurisdiction where used.
  Note that the jurisdiction setting covers stored data, not where requests are processed or where logs go. Check log retention and location settings and limit personal data in logs.
- The In-ADS address API (Estonian Land Board) receives typed address queries: mention it in the privacy policy.

### Other
- Use **aggregated, anonymised** data only for market statistics.
- Retention: delete booking personal data a set time after the rental (keep only what accounting needs); purge old inquiries.
- Customer rights: access, correction, deletion. Company: data export, account deletion.
- Cookies: Cloudflare Web Analytics is cookieless; login cookies are strictly necessary; check Turnstile's cookie/storage behaviour. Goal: **no consent banner needed** **(verify)**.

## 5.5 Outreach to companies (email)

- Estonian electronic communications law limits unsolicited commercial email. Rules differ for **natural persons** (including sole traders/FIE) and **legal persons** **(verify the exact requirements)**.
- Safe approach:
  - **Personal, one-to-one** emails about *their existing listing* ("we listed your public business details; claim or correct your page"), not bulk marketing
  - Clear sender identity, a way to object, removal on request
  - **Phone calls** as the main channel for sole traders
- Keep a log of contacts and objections (admin outreach table).
- Send outreach email from a **different subdomain** than booking notifications, so a complaint can't damage the delivery of booking emails.

## 5.6 Collected content and copyright

- Collect facts (name, contacts, location, prices); don't copy photos or text from websites.
- Don't scrape Google Maps.
- Respect `robots.txt` and website terms where they apply.
- EU database right: don't copy substantial parts of another directory's database.
- Map: OpenStreetMap data is under the ODbL licence, so show the attribution on every map.

## 5.7 Bookings and consumer law

- The **rental contract is between the customer and the company**. The portal is an intermediary, and every booking page and the terms must say so.
- Show the company's identity, price (including VAT where applicable and all mandatory fees), cancellation policy and rental terms **before** the customer submits.
- Distance contracts: leisure services for a specific date are usually exempt from the 14-day withdrawal right, but the customer must be informed **(verify whether hot tub rental falls under the exemption)**.
- "From" prices and estimates must be clearly labelled.

## 5.8 Digital Services Act (DSA)

As an online platform hosting company content: a **single point of contact**, clear content moderation terms, a **notice-and-action**
mechanism, and statements of reasons when removing content. Micro and small enterprises are exempt from some obligations **(verify)**.

## 5.9 Documents to prepare

- [ ] Terms of use (customers)
- [ ] Company terms (listing + booking system), including the DPA and P2B items
- [ ] Privacy policy, including the subprocessor list (Cloudflare, In-ADS)
- [ ] Ranking explanation page
- [ ] Rental terms and cancellation policy **templates** for companies
- [ ] Outreach email templates (reviewed by a lawyer)
- [ ] Record of processing activities (internal)
