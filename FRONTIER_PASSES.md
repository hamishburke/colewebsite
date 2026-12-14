# Frontier passes

Each pass appends a section. Read the latest before starting the next.

## Claude Opus 5.5 — 2026-12-14

Branch `frontier-pass/claude-opus-5-5-2026-12-14`, whole project in scope. Not
pushed, merged or deployed.

**Baselines → after**

- `pnpm verify`: 0 errors, 0 warnings, 1 hint (deprecated `createClient` in
  `scripts/seed-sketches.ts`) → the same, plus 6/6 tests (there were none).
- Build (fallback content, 57 pages): ~3.2 s → ~2.9 s wall, unchanged in practice.
- Homepage, coming-soon build, Playwright at network idle, uncompressed:
  55 requests / 1,683 KB / 42 SVGs → 18 / 320 KB / 5.
- `/illustrations` on a 390 px phone: 54 / 1,595 KB → 18 / 285 KB. Desktop
  1440 px: 64 / 1,595 KB → 51 / 1,197 KB.
- No Lighthouse in the container; numbers above are the comparison.

**Changed**

- Profile links that are not URLs are repaired (missing scheme) or dropped.
  `new URL()` in ContactSection failed the production build on one. (bf1c776)
- `pnpm test`: `node:test` through the existing `tsx`, no new dependency; wired
  into `pnpm verify`. (bf1c776)
- `/index.md` reads Cole's portfolio link and message from site settings like
  the HTML does. (a21564e)
- Lightbox makes the rest of the gallery `inert`, so Tab stays inside. (a6d0400)
- Hero sketches are masked four turns ahead instead of all on load; rotation
  waits on a sketch that has not arrived. Grid drawings sit in a
  `content-visibility: auto` frame. (6543aaf)
- Coming-soon text padded clear of the side nav on phones. (2a8f113)
- Closing the lightbox (Esc, ×, browser Back) no longer replays a whole-page
  ClientRouter transition and now returns focus to the card. Needs a classic
  head script, `src/scripts/history-guard.js`; see its comment. (b3680cd)
- README and CLAUDE.md rewritten where they described removed features. (5fe2f43)

**Considered and rejected**

- Capture-phase `popstate` listener to beat ClientRouter: Chromium still runs
  window listeners in registration order, verified. Hence the head script.
- Gating rotation on mask decode: a mask's load cannot be observed; a matching
  CORS-mode `Image()` preload is the proxy, and it shares the request.
- Adding `contain-intrinsic-size` to grid `li`s: height cannot track width
  there, so offscreen cards would have jumped. The absolute frame avoids it.

**Left for next pass**

- `deploy.yml` uploads every non-HTML file as `immutable, max-age=1y`. That
  includes unhashed `public/scripts/*.js`, `/favicon.svg` and
  `/sketches/<slug>.svg`, so a changed sketch or script can stay stale in
  returning browsers for a year. Fix is to make only `_astro/` immutable.
  Not done: deploy config needs Hamish's go-ahead.
- Reduced-motion visitors still get the rotation, at 1 s, with no pause
  control (WCAG 2.2.2). Product call for Hamish and Cole.
- Coming-soon ships a hardcoded `[Cole's icon / gif]` placeholder on
  production, and ContactSection prints `[email]`/`[CV]`/`[socials]` when a
  site-settings field is empty even with `REQUIRE_CMS_CONTENT`.
- `/illustrations/3` shows number "04": slugs come from file names, numbers
  from Cole's order. Decide which one the URL should carry.
- The lab's state module (~12 KB) ships to production for its defaults only;
  splitting defaults from the panel wiring would trim it.
- `HERO_PHRASES` is down to its first label; the modifiers are dead.
- Profile links have no Contentful-side validation; the build now guards it.

**Opinions**: The code is careful and its "why" comments are accurate, but the
prose docs rot fast: README described three generations of hero at once. Check
claims in comments against runtime behaviour (the lightbox comment was wrong in
a way only a browser shows). The bundled-fallback pattern makes everything
testable without credentials, so use Playwright against `pnpm preview` freely.
The biggest wins left are caching headers and a real design round, not code.
