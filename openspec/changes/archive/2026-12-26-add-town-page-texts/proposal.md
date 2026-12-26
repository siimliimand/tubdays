## Why

Phase 1a asks for unique text on town pages, the main search asset, to avoid thin near-identical pages (docs/02 §2.6,
§2.9). The pages can show `place.content_md`, but nothing can write it.

## What Changes

- An admin page to write and edit the text of each place, with the facts for that place beside it.
- A guard against the same text on two places.
- A short writing guide.

Implements docs/02 §2.6, §2.8. Roadmap phase 1a.

**Not included:** writing the texts, rich formatting, other languages.

## Capabilities

### New Capabilities
- `place-texts`: editing the text of place pages.

### Modified Capabilities

## Impact

- **Owns:** `src/app/admin/places/`, `src/lib/places-admin/`.
- **Shared, edited in task group 1 only:** `src/components/admin/AdminNav.tsx`.
- **Shared, insert only:** `src/lib/i18n/et.ts` (`places.`).
- **Depends on:** nothing. No migration, binding or dependency.
