<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Deploying

- Deploy only with `npm run deploy:staging` or `npm run deploy:production` (`scripts/deploy.sh`), and only when the user asks. Don't call `vinext-cloudflare deploy` or `wrangler deploy` directly: that skips the checks and the database migrations.
- Every push to `main` deploys staging through the same script, so a push is a deploy.
- A migration must work with the code already running: add tables and columns; remove them only once nothing reads them.
- The script doesn't do one-time setup (secrets, buckets, map tiles, seed data). Describe new setup in `docs/setup.md`.
