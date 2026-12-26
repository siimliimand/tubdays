## 1. Contract (do first, commit on its own, after add-inquiry-form group 1)

- [x] 1.1 Account tables and migration `0002`; review the SQL; typecheck passes
- [x] 1.2 Stub `<ClaimLink>` (moving today's note into it) and `<AccountPrivacy>`, and place them on the company and privacy pages
- [x] 1.3 `AUTH_RATE_LIMIT` binding in every environment and the test config; admin nav link with an empty guarded page

## 2. Accounts

- [ ] 2.1 Token, code, hashing and expiry functions in `src/lib/account/`, with boundary tests
- [ ] 2.2 `/sisene`, confirm page, sessions, logout and the access check, with Workers tests for every scenario
- [ ] 2.3 `account-cleanup` job for expired tokens and sessions, registered in `DAILY_JOBS`

## 3. Claiming

- [ ] 3.1 `/noua/<slug>`: code claim, manual request and terms acceptance, with Workers tests
- [ ] 3.2 `/admin/claims`: approve, reject, unlink, removal requests, with access tests
- [ ] 3.3 `/firmade-tingimused` draft and the account privacy text

## 4. Dashboard

- [ ] 4.1 Form parsing to `OfferInput`, contact and description writes, change history, with tests
- [ ] 4.2 `/minu` pages for a phone, hide and confirm prices, removal request, with component tests
- [ ] 4.3 Statistics and completeness, with tests
- [ ] 4.4 Company-supplied label in `PriceText`; real `ClaimLink`

## 5. Checks

- [ ] 5.1 `npm test`, typecheck, lint and build pass
- [ ] 5.2 Apply the migration to staging, then claim and edit a test company from a phone
