# Tamari landing page

The landing page for Tamari: plain HTML, CSS and a few small scripts, with self-hosted OFL fonts.
No build step. On load the page makes one request to anyone else: the star count on the GitHub links
(see below). The waitlist form posts to its own Worker only when someone sends it (see "The
waitlist"). The name, tagline, mark, colours, contact link and GitHub repo live in `brand.js`.

Moved here from `westsoever/miso-miso` (`site/`) with its history.

## Preview

Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 4173
```

then open http://localhost:4173.

## Hosting

Live at https://tamari-studio.pages.dev (Cloudflare Pages), published by hand with `./deploy-page.sh`
from `main` once a change is approved; it uploads only the page's own files. Every push to `main`
first appears on the test copy at https://tamari-studio.github.io/page/ (GitHub Pages). All asset
paths are relative, so the page works under that subpath.
Browsers keep each file for up to 10 minutes, so every stylesheet and script in `index.html`
carries `?v=`; change that value (the same everywhere) with each release, or a visitor can get a new
script next to an old stylesheet.
The "Talk to sales" buttons open `info@sunseekerlabs.dk` (`contactUrl` in `brand.js`).

## The waitlist

Every "Join the waitlist" button leads to the form in the closing section (`#waitlist`). The form
posts to a Cloudflare Worker with a D1 database, kept in `waitlist-worker/` (see its README for
deploying it and downloading the list). Without JavaScript the form is a plain post, and the Worker
sends the visitor back to `#joined` or `#not-joined`, which CSS shows. `waitlist.js` posts it in
place and adds the plan (the button's `data-subject`) and `?ref=` from the page address, so
`https://…/?ref=t1` counts sign-ups from that link. Until `waitlist-worker/deploy.sh` has written the
Worker address into the form's `action` (it starts as `https://WAITLIST_URL/join`), the form falls
back to an email.

## The GitHub link and its star count

The top bar and the footer link to the repo in `BRAND.githubRepo` (`brand.js`; the links in
`index.html` carry the same address, so they work without JavaScript). `stars.js` adds a live star
count: the visitor's browser asks `api.github.com` once, without cookies or a referrer, and keeps the
answer in `localStorage` for an hour. If the request fails, or the repo is private or missing, no
count shows and the link reads as a plain link. This request sends the visitor's IP address to
GitHub, which is why the page no longer says it makes no third-party requests. The repo is
`tamari-studio/tamari`; to change it, change `githubRepo` and the `href` and text of the three
GitHub links in `index.html` together.

## llms.txt

`llms.txt` tells coding agents what Tamari is and how to install it: locally with Docker
(`selfhost/install.sh`) or into a team's own repo with `tamari init` and `tamari install`. The footer links to it. Keep it in step with the CLI.
