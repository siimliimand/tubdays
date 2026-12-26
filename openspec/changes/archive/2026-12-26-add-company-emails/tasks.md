## 1. Contract (do first, commit on its own, after add-company-photos group 1)

- [x] 1.1 `stats_email` table, `company_user.stats_email` and migration `0005`; review the SQL
- [x] 1.2 Stub components placed on the dashboard and privacy pages
- [x] 1.3 `OUTREACH_FROM` in every environment; types regenerated; tests pass

## 2. Outreach

- [x] 2.1 Eligibility, signed links and email texts as pure functions in `src/lib/outreach/`, with tests
- [x] 2.2 Optional sender in `sendEmail`, with tests
- [x] 2.3 Preview and send on `/admin/outreach`, and `/loobu`, with Workers tests

## 3. Statistics email

- [x] 3.1 Month counting and the job, registered in `DAILY_JOBS`, with tests for every scenario
- [x] 3.2 Off link and dashboard switch

## 4. Checks

- [x] 4.1 Privacy text; enabling the subdomain, `LINK_KEY` and contact address forwarding in `docs/setup.md`
- [x] 4.2 `npm test`, typecheck, lint and build pass
- [ ] 4.3 Migrate staging, send both emails to the test recipient, check the sender passes SPF, DKIM and DMARC and that a
      reply to the contact address arrives

      Open at archive (2026-12-26): the sending subdomain, `LINK_KEY` and forwarding are configured and a test email
      sent with wrangler arrived. The staging migration, the two emails sent by the app, the SPF, DKIM and DMARC
      headers and a reply are not checked.
