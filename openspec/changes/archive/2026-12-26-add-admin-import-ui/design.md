## Context

`/admin` exists and verifies the Access JWT inline (`verifyAccessJwt`). `runImport` takes a `SqlRunner`; a runner over the D1
binding already works in `test/workers/db.test.ts`. The importer never overwrites company-supplied data and keeps removed
companies removed.

## Goals / Non-Goals

**Goals:** everything the founder does weekly, safely, from a browser.

**Non-Goals:** several admin roles, an audit log, photo uploads, hard deletion, a polished design.

## Decisions

1. **`requireAdmin()`** in `src/lib/admin/` verifies the Access token (skipped only when `ENVIRONMENT` is `development`). Every page, server action and route calls it; a layout check alone would leave actions open.
2. **Server actions** with plain forms. Validate with the Zod schemas in `@/lib/db/validation`.
3. **Import:** upload up to 1 MB of UTF-8 CSV, show the dry-run report, then apply the same content through `runImport` with a D1 binding runner. The plan is recomputed at apply time and the report shown again.
4. **Company-supplied data:** saving edits for a company that claimed its page sets `status=claimed` and `dataSource=company`, which stops later imports overwriting it. That is also why products, from-prices, service areas and delivery must be editable here.
5. **Removal** sets `status=removed`; rows stay so a re-import can't bring the company back. Slugs are not editable.
6. **Cache:** every successful write calls `revalidateTag(DIRECTORY_CACHE_TAG, { expire: 0 })`. If add-directory-pages isn't merged yet, the constant comes from its contract commit.

## Risks / Trade-offs

- [A later import overwrites a manual fix to an unclaimed company] → The preview lists every change; correct the spreadsheet too.
- [Large imports exceed D1 batch limits] → Test with 500 rows.

## Open Questions

- Does a removal request from a sole trader require erasing their data, beyond hiding it? Check with the lawyer (docs/05 §5.4).
