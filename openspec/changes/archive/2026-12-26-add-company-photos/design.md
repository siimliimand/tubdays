## Context

`FILES` holds map tiles under `tiles/`. Dashboard writes are server actions. Next limits a server action body to 1 MB,
less than a phone photo.

## Goals / Non-Goals

**Goals:** fast pages; no location data or unsafe files published.

**Non-Goals:** see the proposal's "Not included"; cropping or editing.

## Contract

```tsx
// DirectoryCompany gains `photo?: string` (card URL of the first photo); CompanyCard renders it when set
<PhotoGallery slug={string} />       // company page; stub renders nothing
<PhotoLink slug={string} />          // /minu/<slug>; stub renders nothing
<AdminPhotos companyId={string} />   // admin company page; stub renders nothing
```

## Decisions

1. **Resize on upload** with the Images binding into two WebP files, 480 px and 1600 px wide, never enlarged. WebP output
   drops EXIF, including GPS. The original is not kept.
   Cloudflare's docs don't promise this for the binding, so `src/lib/photos/webp.ts` also removes EXIF and XMP chunks
   before storing. They don't say either that the binding turns a picture by its EXIF orientation: task 4.2 checks it.
2. **Route handler for upload**, because of the body limit. It does what a server action would: session, company link,
   accepted terms, and a same-origin check on `Origin`.
3. **Accept** JPEG, PNG and WebP by content, not name, up to 10 MB; at most 8 per company. SVG and HEIC are refused with a
   message.
4. **R2 keys** `photos/<company>/<id>-<size>.webp`. `/photos/<id>/<size>` serves them only while the row exists and the
   company is public, cached for one day.
5. **Table `company_photo`:** company, order, size, uploader, rights confirmed at, created at. The confirmation is stored per
   photo, so the company terms need no new version.
6. **Daily job `photo-cleanup`** deletes objects without a row (deleted companies, failed uploads) older than a day.

## Risks / Trade-offs

- [Someone uploads pictures they may not use] → Confirmation, admin removal, contact address for notices (DSA).
- [Images pricing or limits differ from expectation] → Task 2.1 checks the docs first; two transforms per upload.
- [Photos are not in the database backup] → Accept; companies can upload again. Note it in `docs/setup.md`.
