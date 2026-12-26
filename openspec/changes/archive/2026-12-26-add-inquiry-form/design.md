## Context

`sendEmail()` supports `replyTo`, `inquiry` is already a referral event type, and a Turnstile widget exists with its staging
secret set. Company email addresses are never sent to the browser, and that stays so.

## Goals / Non-Goals

**Goals:** a lead reaches the company and is counted; the form cannot be used to spam.

**Non-Goals:** replies through the portal, asking several companies at once, companies reading inquiries in their dashboard,
availability or prices in the form.

## Contract

```ts
// src/lib/turnstile/index.ts
export function verifyTurnstile(token: string | null, ip: string | null): Promise<boolean>;
// src/lib/email/recipient.ts: the address in production, else the EMAIL_TEST_RECIPIENT secret, else null (do not send)
export function deliveryAddress(env: Cloudflare.Env, address: string): string | null;
```

```tsx
<Turnstile />                  // src/components/turnstile: submits the token as `cf-turnstile-response`
<InquiryForm slug={string} />  // src/components/inquiry: server component on the company page; stub renders nothing
<InquiryPrivacy />             // src/components/inquiry: section of /privaatsus; stub renders nothing
```

The Turnstile check and `deliveryAddress` are written fully in task group 1, because the claim change needs them.

## Decisions

1. **A server action** validates with Zod, checks Turnstile and the `INQUIRY_RATE_LIMIT` binding (5 per minute per IP,
   keyed and not stored), stores the row, sends, then updates its status: `sent`, `failed` or `suppressed` (no recipient
   outside production).
2. **The form appears** only for a public company that has an email address and no `doNotContact` mark. The server checks
   the same again.
3. **Company email** carries every field with `replyTo` set to the customer. **Confirmation** carries only company, dates,
   place and product: no free text or names, so the form cannot deliver a spammer's message to a third party.
4. **Table `inquiry`:** company, dates, place, product type, people, message, name, email, phone, status, created time.
   Cascades on company delete.
5. **Retention 12 months**, as the daily job `inquiry-retention`; the admin can delete one sooner on request.
6. **Logs** carry the inquiry id and error type, never the customer's data.
7. **Locally and in tests** Turnstile uses Cloudflare's always-pass test keys.

## Risks / Trade-offs

- [Unclaimed companies receive mail they did not ask for] → It is one customer's request, not marketing; the footer says
  how to stop it. Include in the lawyer review (docs/05 §5.5).
- [The listed address is wrong or unread] → The confirmation tells the customer to call if there is no answer; the admin
  sees failures.
- [Turnstile secret missing in production] → The form refuses to send; `docs/setup.md` already lists the secret.

## Open Questions

- Is 12 months the right retention? Owner to confirm with the privacy text.
