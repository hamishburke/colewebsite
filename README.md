# coleanderson

Portfolio site for Cole Anderson. Static build, headless CMS, served from S3
behind CloudFront.

**The home hero and oversized homepage links are the first design pass.** The
remaining content stays a wireframe of the decided structure. Read
`docs/design/wireframe.md` before changing anything here — it carries the sitemap,
the routes, and the open questions each page is waiting on. `docs/design/brief.md`
is still the authority on what the site is for.

## Running it

```bash
pnpm install
cp .env.example .env    # works without credentials — placeholder content
pnpm dev                # http://localhost:4321
```

Without Contentful credentials the site builds against
`src/lib/fallback-content.ts`, so it runs before the CMS space exists. Bracketed
placeholders and dashed boxes are deliberate: nothing should read as finished
when it is not.

| Command                         | Does                                    |
| ------------------------------- | --------------------------------------- |
| `pnpm dev`                      | Dev server                              |
| `pnpm build`                    | Static build to `dist/`                 |
| `pnpm verify`                   | Format check, lint, and `astro check`   |
| `pnpm cf:migrate -- --env test` | Rehearse the content model              |
| `pnpm cf:migrate -- --yes`      | Apply the content model to master       |
| `pnpm cf:preview`               | Put an "Open preview" button on entries |
| `pnpm cf:webhook`               | Wire publishing to a rebuild            |

## Routes

`/` · `/illustrations` · `/illustrations/<slug>` · `/design` · `/photography` ·
`/work/<slug>` · `/photography/<slug>` · `/contact` · a real `/404` · `/sitemap`
(the wireframe's own map, not part of the site) · `/config` (what the build was
made with) · `/index.md` (the homepage for agents sending `Accept: text/markdown`)
· `/sketches/<slug>.svg` (same-origin copies of the Contentful sketches).

A coming-soon build (`PUBLIC_COMING_SOON=true`, production's default) serves only
the allowlist in `src/lib/live-routes.ts`; every other route becomes a redirect
to `/`.

```
src/
  layouts/BaseLayout.astro  the shell: head, SEO, JSON-LD, lab defaults
  components/               hero, gallery, coming-soon sections, side nav, lab
  lib/                      content model, Contentful access, hero, lab, nav
  pages/                    routes
  scripts/                  classic scripts that must run before the modules
  styles/                   site.css (shared), wireframe.css (throwaway)
tests/                      node:test, run with `pnpm test`
infra/                      CDK app — buckets, distributions, DNS, CI roles
migrations/                 Contentful content model, declared as desired state
```

### Home hero

Cole's "Hero Intro" (`src/components/HomeHero.astro`). On a fresh load the
traced flower in `src/lib/hero/intro-art.ts` floats in piece by piece;
`public/scripts/hero-intro.js` sets `data-play` before first paint, and a
client-side return to `/` skips it. Once it lands, the sketches take over and
rotate (`HERO_ROTATION` in `src/lib/hero.ts`: 0.3 s, 1 s with reduced motion),
pausing while the hero is off screen or the tab is hidden. Once per visitor, ever,
"break it!" flashes for 80 ms beside them (`src/lib/hero/flash.ts`); `/?breakit`
replays it on dev and test builds. Each sketch's drawing
is fetched four turns ahead of its slot, not all at once. Scrolling the first
screen pushes the pinned drawing back and blurs it. The visible heading is the
art; "I am human" is a hidden `h1`.

Sketches come from Contentful's `sketch` type in Cole's order. With none there,
the build falls back to `src/assets/hero_*.svg` (even in production, because they
are Cole's real drawings), with `hero_5`, the flower, first.
`pnpm cf:seed-sketches -- --yes` uploads those same files. Sketches render as
CSS masks in the ink colour, so they must be SVG.

The drawing links to `/illustrations`, a grid. Each `/illustrations/<slug>` is a
prerendered page with the lightbox already open; on the grid the same URLs are
reached with `pushState`, and Back closes the lightbox without a page
transition (`src/scripts/history-guard.js` explains why that needs a head
script). "Show on the homepage" links to `/?illustration=<slug>`, which holds
the rotation on that sketch until the visitor presses the play button.

In a coming-soon build the homepage continues with `ComingSoon.astro` (Cole's
message and the temporary-portfolio link), `ContactSection.astro` (with the
notify-me form when `PUBLIC_SIGNUP_ENDPOINT` is set), and `SideNav.astro`, a
line menu that draws in once the hero has scrolled away. Sections marked
`data-snap` come to rest centred: `src/lib/snap.ts` for wheels and keys, CSS
scroll-snap in `site.css` for touch.

In development and noindex (test) builds, the bottom-right **Site lab** exposes
the hero, type, colour, layout, motion and texture settings, written to URL
parameters for sharing. Cole's chosen values are the lab's defaults, which
`BaseLayout` renders inline so production paints with them from the first frame.

Astro's `ClientRouter` keeps navigation in the document: routes slide in as
panels from the right and Back slides them away (`src/lib/navigation.ts`).
`src/lib/scroll.ts` adds Lenis for wheel scrolling; touch keeps native inertia
and reduced motion keeps native scrolling and swaps pages without the slide.

UI controls use the local Lucide SVGs through `src/components/Icon.astro` and the
shared `.icon-control` style, with accessible names and 44 px targets. The icon
licence ships at `public/licenses/lucide.txt`.

## What is not decided yet

**The design beyond the home hero.** No wider typeface, scale, grid or motion system. Colour
tokens, the Tailwind utility layer, both fonts and every primitive were removed
with the first design round. `lib/theme.ts` still exists — the CMS palette is
framework, not design — but nothing renders it.

## Rules that bite

- **`src/styles/wireframe.css` is throwaway.** Nothing goes in it that is worth
  keeping, and it is deleted when the next design round starts. It is already
  breaking the old "no hardcoded values" rule, deliberately.
- **The domain lives in settings, not in a file.** It is `coleanderson.nz`, and
  no code path reads it from this repo: the build reads `PUBLIC_SITE_URL`,
  `deploy.yml` builds that from the `SITE_DOMAIN` repository variable, and the
  CDK site stacks take theirs from context. Deciding it was a settings change;
  changing it should be one too.
- **Content is the CMS's job.** No copy about Cole gets invented in this repo.
  `src/lib/wireframe-content.ts` is the one exception and says so in its header:
  it exists because `/photography` has no content type behind it yet.
- **Contentful shapes stop at `contentful-map.ts`.** Templates see the types in
  `content-types.ts` and never a raw entry, so swapping CMS touches one module.

## Deploying

Releases are tags; merging to `main` deploys nothing. A pushed `test-v*` tag
deploys `test.<domain>` (behind basic auth, Contentful's Preview API, noindex,
Site lab on) and a `prod-v*` tag deploys production with `REQUIRE_CMS_CONTENT=true`,
so a missing site-settings entry fails the build rather than shipping a
placeholder. A Contentful publish rebuilds each environment from its own newest
tag. Infrastructure deploys separately; see `infra/README.md`.

```bash
git tag prod-v0.0.11 && git push origin prod-v0.0.11
```
