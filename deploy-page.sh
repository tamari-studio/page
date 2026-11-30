#!/usr/bin/env bash
# Publishes the page to Cloudflare Pages (https://tamari-studio.pages.dev) from the current checkout.
# Copies only the page's own files (no repo notes, no Worker source) into a temp folder and deploys it.
# Needs a Cloudflare login (`npx wrangler login`). Run from main after a merge.
set -euo pipefail
cd "$(dirname "$0")"
dist=$(mktemp -d)
trap 'rm -rf "$dist"' EXIT
rsync -a --include='INSTALL.md' --exclude='*.md' --exclude='*.sh' --exclude='waitlist-worker' --exclude='wrangler.jsonc' --exclude='.*' ./ "$dist/"
npx --yes wrangler@4 pages deploy "$dist" --project-name tamari-studio --branch main --commit-hash "$(git rev-parse HEAD)" --commit-message "$(git log -1 --format=%s)" --commit-dirty=true
