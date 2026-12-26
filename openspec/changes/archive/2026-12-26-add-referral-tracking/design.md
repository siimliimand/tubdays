## Context

`recordReferralEvent` validates strictly, stores only company, type, page, channel and time, and cuts the query string from
`page`. `robots.txt` rules already disallow `/go/` and `/api/`.

## Goals / Non-Goals

**Goals:** count real contact actions; never block the visitor; store nothing about them.

**Non-Goals:** dashboards and reports, inquiry form, unique-visitor counting, ad-click style fraud protection.

## Contract

```tsx
// src/components/contact/index.tsx — stubs render nothing
<ContactActions slug={string} from={string}
  contacts={{ website: boolean; phone: boolean; email: boolean; facebook: boolean; instagram: boolean }} />
<TrackView slug={string} from={string} />
```

The props take flags, never the values, so no phone number or email reaches cached HTML.

## Decisions

1. **`GET /go/<slug>?to=website|facebook|instagram|email&from=<path>`** looks the destination up in the database (never from the URL, so there is no open redirect), records, and answers 302 with `Cache-Control: no-store`. `http(s)` destinations get `utm_source=tubdays.com&utm_medium=referral`; email becomes `mailto:`.
2. **Plain `<a>` links**, never the Next `<Link>`: prefetching would count clicks nobody made. `HEAD` records nothing.
3. **Phone:** `POST /api/companies/<slug>/phone` returns the number and records `phone_reveal`; the client then shows a `tel:` link.
4. **Views:** `POST /api/companies/<slug>/view` once per page load, `keepalive`, answering 204.
5. **Bots:** requests whose user agent looks like a crawler or link preview are served but not counted. The user agent is checked and discarded.
6. **Failure** to record never fails the request.
7. No rate limit in 1a: the numbers are public facts, and counts are indicative. Revisit if the statistics show abuse.

## Implementation Notes

- Facebook and Instagram clicks are stored as `website_click`: there is no separate event type.
- A request without a user agent is treated as a crawler.
- The phone and view requests send `from` in a JSON body, so it is in no URL.
- Events are written with `waitUntil`, after the response.
- Not done: the staging check on a phone (task 4.2), which needs the company page from add-directory-pages, including
  whether `mailto:` through the redirect opens a mail app on iOS and Android.

## Risks / Trade-offs

- [Counts can be inflated by scripts] → Say "indicative" in admin reports; add limits before showing companies their numbers (1b).
- [`mailto:` through a redirect may not open a mail app everywhere] → Test on iOS and Android; fall back to revealing the address like the phone number.
