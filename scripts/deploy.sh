#!/usr/bin/env bash
# Deploys one environment: checks, database migrations, build and deploy, smoke test. Stops at the first
# failure. Run it as `npm run deploy:staging` or `npm run deploy:production` (docs/setup.md, "Deploying").
# Staging's automatic build runs it too.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

case "${1:-}" in
  staging) url=https://staging.tubdays.com ;;
  production) url=https://tubdays.com ;;
  *)
    echo "Usage: $0 staging|production" >&2
    exit 2
    ;;
esac
env=$1

step() { printf '\n==> %s\n' "$1"; }
fail() {
  printf '\nDeploy stopped: %s\n' "$1" >&2
  exit 1
}

# The Worker is built from the folder, not from git. Notes and docs never reach it.
changes=$(git status --porcelain -- . ':!openspec' ':!docs' ':!*.md')
if [ -n "$changes" ]; then
  echo "$changes" >&2
  fail "commit or set aside the changes above first."
fi

if [ "$env" = production ]; then
  [ "$(git branch --show-current)" = main ] || fail "production is deployed from main only."
  [ -t 0 ] || fail "production is deployed by hand, from a terminal."
  read -r -p "Deploy $(git log -1 --format='%h %s') to production? Type 'production': " answer
  [ "$answer" = production ] || fail "not confirmed."
fi

step "Checks"
npm run typecheck
npm run lint
npm test

step "Database migrations ($env)"
# No input, so wrangler applies without asking: answering "no" to its question would still exit with
# success, and the new code would go out without its tables.
npx --no-install wrangler d1 migrations apply DB --env "$env" --remote </dev/null

step "Build and deploy ($env)"
npx --no-install vinext-cloudflare deploy --env "$env"

step "Smoke test ($url)"
# The sitemap reads the companies, which /api/health does not.
for path in /api/health /sitemap.xml; do
  curl -fsS -o /dev/null --max-time 20 --retry 5 --retry-delay 3 --retry-all-errors "$url$path" ||
    fail "$url$path does not answer. To go back: npx wrangler rollback --env $env (migrations stay applied)."
  echo "ok $path"
done
