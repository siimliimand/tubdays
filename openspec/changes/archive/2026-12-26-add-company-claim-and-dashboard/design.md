## Context

The schema already has `claimed` status and `dataSource = company`, which makes imports skip a company. Admin forms and
writes (`parseOffer`, `saveOffer`) already validate and save a company's offer. There are no user accounts.

## Goals / Non-Goals

**Goals:** only the company can edit its page; claiming takes a few minutes on a phone.

**Non-Goals:** see the proposal's "Not included".

## Contract

```tsx
<ClaimLink slug={string} />  // src/components/account: on the company page. The stub renders today's "email us" note.
<AccountPrivacy />           // src/components/account: section of /privaatsus; stub renders nothing
```

Paths: `/noua/<slug>` (claim), `/sisene` (login), `/minu` and `/minu/<slug>` (dashboard).

## Decisions

1. **Own small magic-link login, not Better Auth** (open in docs/09): two flows, no passwords or OAuth, a few tables, no
   dependency. Revisit when Phase 2 adds staff users.
2. **Tables:** `account_user`, `company_user` (with accepted terms version and time), `login_token`, `session`,
   `claim_request`, `company_audit`. Tokens, codes and session ids are stored only as SHA-256 hashes.
3. **Claim by code:** 6 digits, to the listed company email only, valid 15 minutes, 5 tries, at most 3 codes per company per
   day, tied to the browser that asked. The page shows the address masked. Success creates the user with that email, links the
   company, sets it `claimed` and `company`-supplied, and sets outreach to `claimed`.
4. **Manual claim:** the form stores a `claim_request`; the admin checks by calling the listed number, then approves with an
   email address, which gets a login link.
5. **Login link:** single use, 15 minutes. It opens a page with a button that POSTs, so mail scanners cannot use it up. The
   answer is the same whether or not the address has an account.
6. **Session:** random token in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie, 30 days. It is strictly necessary, so no
   consent banner.
7. **Every page and action** checks the session and the link to that company on the server. Server actions only, for Next's
   origin check.
8. **Editing** has its own form parsing that produces the admin's `OfferInput` and calls `saveOffer`; contacts and
   description are a separate write. The source of a company-supplied price is the company's page on this portal, the checked
   date is today, and `PriceText` shows "Ettevõtte esitatud" for it. Saving expires the directory cache tag.
9. **Prices stay "from" prices.** Confirmed totals need price rules that the schema does not have yet.
10. **Removal** is a request the admin carries out; hiding prices takes effect at once.
11. **Outside production** all mail goes through `deliveryAddress`, so a staging claim never emails a real company.

## Risks / Trade-offs

- [The listed email is wrong or controlled by someone else] → The admin sees every claim, can unlink a user and restore
  values from `company_audit`.
- [Someone triggers codes to annoy a company] → Turnstile, rate limit and the daily cap.
- [Company prices go stale and hide after 180 days] → The dashboard warns and has a "still correct" button.
- [Company terms are a draft] → Lawyer review before production (P2B, DSA).
