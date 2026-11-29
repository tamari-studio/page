# Waitlist Worker

The endpoint behind the waitlist form on the landing page: a Cloudflare Worker (`src/index.js`) with
one D1 database (`migrations/`). It takes `POST /join` from the page origins listed in `PAGES`
(`wrangler.toml`) and returns the list as CSV on `GET /export` to whoever has the export token.

What it does with a sign-up:

- Checks that the request comes from a listed page (CORS and the `Origin` header).
- Allows at most 5 posts per visitor IP per minute (Cloudflare's rate limiter; the IP is not stored).
- Drops it silently when the hidden `nickname2` field is filled in (a honeypot for bots).
- Checks the email, lower-cases it, and stores it once with `ref` (from `?ref=`), `plan` (the button
  that led to the form), the page origin and the time. A second sign-up with the same address
  changes nothing and gets the same answer, so the form doesn't reveal who is on the list.
- Answers the page's script with JSON, and a plain form post with a redirect to `#joined` or
  `#not-joined` on the page.

The data is kept in a D1 database in the EU jurisdiction.

## Deploy

```sh
npx wrangler login        # once, in a browser
./deploy.sh
```

`deploy.sh` creates the database and writes its id into `wrangler.toml`, applies the migrations,
deploys the Worker, makes an export token (kept in the macOS Keychain as `tamari-waitlist-export`,
never printed) and sets it as the Worker secret `EXPORT_TOKEN`, then writes the Worker address into
the form's `action` in `../index.html`. Commit `wrangler.toml` and `index.html`. Running it again
redeploys and keeps the database and the token.

## Read the list

```sh
curl -sH "Authorization: Bearer $(security find-generic-password -s tamari-waitlist-export -w)" \
  https://tamari-waitlist.<your-subdomain>.workers.dev/export > waitlist.csv
```

Sign-ups per `ref`:

```sh
npx wrangler d1 execute tamari-waitlist --remote \
  --command "SELECT ref, plan, COUNT(*) AS n FROM signups GROUP BY ref, plan ORDER BY n DESC"
```

To take someone off the list: `--command "DELETE FROM signups WHERE email = '<address>'"`.

## Run it locally

```sh
cat > .dev.vars <<'VARS'
PAGES='{"http://localhost:4173":"http://localhost:4173/"}'
EXPORT_TOKEN=dev-token
VARS
npx wrangler d1 migrations apply tamari-waitlist --local
npx wrangler dev --port 8799
```

Then serve the page (`python3 -m http.server 4173` in the folder above) with the form's `action`
set to `http://localhost:8799/join` (don't commit that).
