## 1. Contract (do first, commit on its own)

- [x] 1.1 Add `src/components/contact/index.tsx` stubs exactly as in design.md; typecheck passes

## 2. Server

- [x] 2.1 Pure helpers in `src/lib/referral/`: `utm` URL building, `from` cleaning, crawler detection, with tests
- [x] 2.2 `/go/[company]` route with Workers tests for every redirect scenario
- [x] 2.3 Phone and view endpoints with Workers tests

## 3. Components

- [x] 3.1 `ContactActions` (plain links, reveal button, loading and failure states) with component tests
- [x] 3.2 `TrackView` with a test that it sends once

## 4. Checks

- [x] 4.1 `npm test`, typecheck, lint and build pass
- [ ] 4.2 (needs add-directory-pages merged) On staging, click each action on a phone and confirm one event each in D1
