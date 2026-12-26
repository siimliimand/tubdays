## 1. Contract (do first, commit on its own, after add-calendar-link-availability group 1)

- [x] 1.1 `company_photo` table and migration `0004`; review the SQL
- [x] 1.2 `photo` field, its rendering in `CompanyCard`, stub components placed on their pages
- [x] 1.3 Images binding in every environment and the test config; types regenerated; tests pass

## 2. Upload and serving

- [x] 2.1 Check the Images binding's limits, pricing and local emulation in Cloudflare's docs
- [x] 2.2 File type, size and count checks in `src/lib/photos/`, with tests
- [x] 2.3 Upload handler and `/photos/<id>/<size>`, with Workers tests

## 3. Pages

- [x] 3.1 Dashboard page: upload with progress, order, delete, on a phone, with component tests
- [x] 3.2 Gallery, admin removal, "photo" in the dashboard's missing list
- [x] 3.3 `photo-cleanup` job with tests

## 4. Checks

- [x] 4.1 `npm test`, typecheck, lint and build pass
- [ ] 4.2 Migrate staging and upload from an iPhone and an Android phone; check the served files have no GPS data
