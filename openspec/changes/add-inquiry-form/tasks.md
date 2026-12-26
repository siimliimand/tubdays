## 1. Contract (do first, commit on its own, after add-scheduled-backups group 1)

- [x] 1.1 `inquiry` table and migration `0001`; review the SQL; typecheck passes
- [x] 1.2 Turnstile check, `<Turnstile />` and `deliveryAddress`, with tests
- [x] 1.3 Stub `<InquiryForm>` and `<InquiryPrivacy>` and place them on the company and privacy pages
- [x] 1.4 `INQUIRY_RATE_LIMIT` binding in every environment and the test config; admin nav link with an empty guarded page

## 2. Submission

- [x] 2.1 Validation and both email texts as pure functions in `src/lib/inquiry/`, with tests including the date boundaries
- [x] 2.2 Server action: checks, store, send, status, referral event, with Workers tests for every scenario
- [x] 2.3 Form with errors, sending and sent states, with component tests

## 3. Admin and retention

- [x] 3.1 `/admin/inquiries` list and delete, with access tests
- [x] 3.2 `inquiry-retention` job, registered in `DAILY_JOBS`, with tests
- [x] 3.3 Privacy text: inquiries, recipients, 12 months, backups kept up to 90 days

## 4. Checks

- [x] 4.1 `npm test`, typecheck, lint and build pass
- [ ] 4.2 Apply the migration to staging, set `EMAIL_TEST_RECIPIENT` and send one inquiry from a phone
