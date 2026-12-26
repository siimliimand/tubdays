## Context

`outreach` holds status, last contact and `doNotContact`; the inquiry form is hidden for companies with that mark.
`sendEmail` always sends from `EMAIL_FROM`. `deliveryAddress` keeps staging mail away from real people.

## Goals / Non-Goals

**Goals:** invite every company lawfully and personally; show claimed companies their numbers.

**Non-Goals:** see the proposal's "Not included".

## Contract

```tsx
<StatsEmailToggle slug={string} />  // /minu/<slug>; stub renders nothing
<OutreachPrivacy />                 // /privaatsus; stub renders nothing
```

## Decisions

1. **One company per click.** The admin previews and may edit the personal part before sending. No "send to all".
2. **Who may be emailed:** public, unclaimed, with an email, no `doNotContact`, not contacted in 30 days. A `FIE` is never
   emailed (a natural person; call instead). `unknown` type needs an extra confirmation that it is not a sole trader.
3. **`sendEmail` gains an optional sender** restricted to the configured `OUTREACH_FROM`
   (`noreply@uudised.tubdays.com`). Replies go to the contact address.
4. **Signed links** (HMAC with `LINK_KEY`) for opting out: no tokens to store, and they keep working. `/loobu` shows what
   will stop and needs a button press, so mail scanners change nothing.
5. **Objection** sets `doNotContact`. Because of the existing rule this also removes the inquiry form, and the page says so
   and offers removal of the listing.
6. **Statistics email:** a daily job sends the previous Tallinn month's counts on the first run of a month, catching up until
   the 7th. A `stats_email` row per company, user and month prevents duplicates. Months with no activity are skipped.
7. **Migration:** `stats_email` table and `company_user.stats_email` (default on).

## Risks / Trade-offs

- [Unsolicited mail law] → One-to-one, about their listing, objection in every email; lawyer review before the first send.
- [Company type is wrong or unknown] → The confirmation is logged with the outreach note.
- [A new subdomain lands in spam] → Low volume and personal text; send a few first and check.
