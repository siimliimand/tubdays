## Context

`<BookingFlow slug channel>` does the booking. `src/proxy.ts` runs on every request and sets no framing headers today.

## Goals / Non-Goals

**Goals:** pasteable by someone who is not a developer; safe on a stranger's website.

**Non-Goals:** WordPress plugin, public API, Russian and English, custom domains.

## Decisions

- **Paths, not subdomains:** `/broneeri/<slug>` and `/vidin/<slug>` on the main domain, instead of `book.` and
  `widget.` (docs/03). No new DNS; subdomains can redirect here later. Both are `noindex`.
- **Own layout** without the portal header, search or footer links: company name, photo, booking, a small
  "powered by" line to the portal's home page, and links to terms and privacy.
- **Script** `/widget/v1.js`, no dependencies, under 5 KB: inserts an iframe next to its tag (or a button opening it)
  and sets the height from `postMessage`, accepting only messages from the portal's origin and that frame.
- **Framing.** `proxy.ts` sends `Content-Security-Policy: frame-ancestors 'none'` everywhere except `/vidin/`, which
  allows any parent. This also closes clickjacking on the dashboard and admin.
- **No cookies or storage** in the frame; the form is protected by Turnstile and the Origin check of our own origin.
- **Accent colour:** one optional `data-color`, accepted only as `#rrggbb`.
- **Booking off:** both pages show the company's own contact actions, never other companies.
- **Channel** `link` or `widget` is set by the server from the route, not from a parameter.

## Risks / Trade-offs

- [Website builders block scripts] → the fixed-height iframe snippet.
- [Anyone can embed another company's widget] → bookings still go to the right company; accepted.
- [`v1.js` is cached on sites] → short cache lifetime, and breaking changes get `v2`.
