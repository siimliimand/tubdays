## 1. Access and layout

- [x] 1.1 Make sure `src/lib/directory/types.ts` (add-directory-pages 1.1) is on your branch
- [x] 1.2 `requireAdmin()` with tests; move the existing `/admin` page to it; admin navigation

## 2. Companies

- [x] 2.1 Queries for list, detail and filters with Workers tests
- [x] 2.2 List page with search and filters
- [x] 2.3 Edit company details, location and status, with validation and claimed handling
- [x] 2.4 Edit products, from-prices, service areas and delivery
- [x] 2.5 Hide and remove with confirmation; test that import keeps removed companies removed
- [x] 2.6 Outreach form and next-to-contact list

## 3. Import

- [x] 3.1 D1 binding `SqlRunner` in `src/lib/admin/`, tested with a 500-row file
- [x] 3.2 Upload, preview and apply pages with size and encoding checks

## 4. Reports and checks

- [x] 4.1 Freshness report with tests
- [x] 4.2 Referral counts with tests
- [x] 4.3 Tests that every action refuses a missing token and revalidates the tag
- [x] 4.4 `npm test`, typecheck, lint and build pass
- [ ] 4.5 On staging: import a file, edit and hide a company through Access
