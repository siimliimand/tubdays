## Context

Daily jobs live in `worker/jobs.ts`. `sendStatsEmails` shows the pattern: insert a row before sending, delete it if
the send fails. `deliveryAddress` keeps staging from writing to real people.

## Goals / Non-Goals

**Goals:** a company can act before, or soon after, its page loses information.

**Non-Goals:** reminders to unclaimed companies (that is outreach, with its own legal limits), SMS, settings pages.

## Decisions

- **Service messages, not marketing.** Sent from `EMAIL_FROM` with the contact address as reply-to. They concern the
  company's own account, so the statistics switch does not turn them off.
- **Recipients.** Linked users of `claimed` companies who accepted the terms.
- **Prices.** The oldest date among shown prices: a product's rate `confirmed_at` if it has one, else its public
  price `checked_at`. At age 150 days or more: "hidden on <date>". Over 180: "now hidden". One company gets one email
  per stage and date.
- **Calendars.** A feed whose last successful read (or, if never, its creation) is over 24 h old. One email per
  company listing the feed labels, never the link or its host.
- **Our own outage.** If three or more feeds exist and none has been read in 24 h, the fault is ours: send no
  calendar emails. `add-operator-summary` reports the feeds.
- **Once.** `company_reminder(company_id, kind, key, sent_at)`, primary key on the first three. `key` is the price
  date, or `<feed id>:<last success or "never">`, so a recovery followed by a new failure sends again, followed by
  `:<user id>`. A row per recipient lets a rejected message be retried without repeating it to the company's other
  users. Migration `0007`.
- **Which date.** The warning takes the oldest price aged 150 to 180 days, the "hidden" email the one hidden last,
  so that a long-hidden price doesn't silence the others. As in `readCompanies`, a fresh rate also takes the
  company-wide prices off the page, so they are not reminded about.
- **Links** go to `/minu/<slug>`, which asks for the usual login link. No tokens in these emails.

## Risks / Trade-offs

- [First run finds many old prices at once] → only claimed companies, one email each.
- [A company ignores the email] → the page already degrades safely; no repeats.
- [Sending fails] → the row is removed and the next day tries again.
