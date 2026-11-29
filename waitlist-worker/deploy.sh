#!/usr/bin/env bash
# Sets up and deploys the waitlist Worker, then points the page's form at it. Safe to run again.
# Needs: a Cloudflare login (`npx wrangler login`). Writes the database id into wrangler.toml and the
# Worker address into ../index.html; commit both.
set -euo pipefail
cd "$(dirname "$0")"
WRANGLER=(npx --yes wrangler@4 --config wrangler.toml)
KEYCHAIN=tamari-waitlist-export

"${WRANGLER[@]}" whoami >/dev/null 2>&1 || { echo "Not logged in to Cloudflare. Run: npx wrangler login" >&2; exit 1; }

# 1. The database, in the EU jurisdiction (the list holds personal data).
if grep -q '^database_id = "00000000-' wrangler.toml; then
  out=$("${WRANGLER[@]}" d1 create tamari-waitlist --jurisdiction eu 2>&1) || { echo "$out" >&2; exit 1; }
  id=$(printf '%s' "$out" | grep -oE '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}' | head -1)
  [ -n "$id" ] || { echo "$out" >&2; echo "Could not read the database id." >&2; exit 1; }
  sed -i '' "s/^database_id = \"00000000-[0-9-]*\"/database_id = \"$id\"/" wrangler.toml
  echo "Created D1 database tamari-waitlist ($id)."
fi
"${WRANGLER[@]}" d1 migrations apply tamari-waitlist --remote

# 2. The Worker.
out=$("${WRANGLER[@]}" deploy 2>&1) || { echo "$out" >&2; exit 1; }
url=$(printf '%s' "$out" | grep -oE 'https://tamari-waitlist\.[a-z0-9-]+\.workers\.dev' | head -1)
[ -n "$url" ] || { echo "$out" >&2; echo "Could not read the Worker address." >&2; exit 1; }
echo "Deployed: $url"

# 3. The export token: made once, kept in the macOS Keychain, never printed.
if ! security find-generic-password -s "$KEYCHAIN" >/dev/null 2>&1; then
  security add-generic-password -a "$USER" -s "$KEYCHAIN" -w "$(openssl rand -hex 32)"
  echo "Stored a new export token in the Keychain ($KEYCHAIN)."
fi
security find-generic-password -s "$KEYCHAIN" -w | "${WRANGLER[@]}" secret put EXPORT_TOKEN >/dev/null
echo "Set EXPORT_TOKEN on the Worker."

# 4. Point the page's form at the Worker.
sed -i '' -E "s#action=\"https://(WAITLIST_URL|tamari-waitlist\.[a-z0-9-]+\.workers\.dev)/join\"#action=\"$url/join\"#" ../index.html
grep -q "action=\"$url/join\"" ../index.html && echo "index.html: the form now posts to $url/join"

cat <<NEXT

Done. Next:
  - Commit wrangler.toml and index.html on the PR branch.
  - Download the list:  curl -sH "Authorization: Bearer \$(security find-generic-password -s $KEYCHAIN -w)" $url/export > waitlist.csv
NEXT
