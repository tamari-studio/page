# Agent notes for tamari-studio/page

The Tamari landing page: plain HTML, CSS and a few scripts, no build step. The one request to anyone
else on load is the GitHub star count (`stars.js`); it hides itself when it fails. The waitlist form
(`waitlist.js`) posts to the page's own Worker (`waitlist-worker/`), and only when someone sends it.
Add no other. See README.md for what lives where.

## Two stages: test on GitHub Pages, publish to Cloudflare by hand

- **Test (staging):** GitHub Pages serves `main` at https://tamari-studio.github.io/page/. Every push
  to `main` lands there, so that is where changes get checked. After pushing, check that the Pages
  build finished (`gh api repos/tamari-studio/page/pages/builds/latest`).
- **Live (production):** Cloudflare Pages serves https://tamari-studio.pages.dev. Nothing reaches it
  until the owner says the test page is good; then run `./deploy-page.sh` from an up-to-date `main`.
- Work on a branch and merge only when the owner says so. No custom domain until the owner buys
  tamari.studio. The waitlist Worker deploys separately (`waitlist-worker/deploy.sh`) and serves both
  stages, so sign-ups made while testing land in the same list (use `ref=test`).

## Change `?v=` with every release

Browsers keep each file for up to 10 minutes. Without a new version tag, a visitor can run a new
script against an old stylesheet, and the page breaks in ways that are hard to see (the top bar
snapped instead of sliding).

- Every stylesheet and script in `index.html` loads with `?v=<value>`, the same value everywhere.
- When a release changes any CSS or JS file, set a new value in the same commit:
  `sed -i '' 's/?v=[0-9][0-9-]*/?v=NEW/g' index.html` (use the date plus a counter, e.g. `20261125-1`).
- A new stylesheet or script gets the tag too.

## Motion rules

- `index.html` is the finished page. Scripts only add motion, so the page must read fully without
  JavaScript and with `prefers-reduced-motion: reduce`. Test both after a change.
- Only animate `transform` and `opacity` where you can. Check scroll smoothness in a real browser.
