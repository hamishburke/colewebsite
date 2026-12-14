# CLAUDE.md

Guidance for Claude Code (claude.ai/code) working in this repository.

## Commands

```bash
pnpm dev       # Dev server on :4321
pnpm build     # Static build to dist/
pnpm verify    # format:check + lint + astro check + test — run before calling anything done
pnpm check     # astro check on its own
```

Releases are tags, and merging to `main` deploys nothing. A pushed `test-v*` tag
deploys test and a `prod-v*` tag deploys production
(`git tag prod-v0.0.2 && git push origin prod-v0.0.2`). A Contentful publish
rebuilds each environment from its own newest tag.

Infrastructure is a separate pnpm project. Install and run it from inside
`infra/`, and use `pnpm exec cdk`, never `npx cdk`.

`pnpm test` runs `tests/*.test.ts` with `node:test` through `tsx`; there is no
browser test suite.

## Architecture

Portfolio site for Cole Anderson: **Astro** static build, **Contentful** for
content, **AWS** (S3 + CloudFront + Route 53) for hosting, all defined in **CDK**
under `infra/`. Tailwind v4 is still installed and wired into `astro.config.mjs`,
but nothing imports it any more — see Styling below.

Migrated off Next.js + Sanity + Vercel in August 2026. Nothing of that stack
remains.

### Content

Contentful types — `project`, `note`, `about`, `siteSettings`, `sketch` — declared in
`migrations/definitions/` as desired state and applied with `pnpm cf:migrate`.
Field ids live once in `src/lib/content-model.ts`; the migrations and
`src/lib/contentful-map.ts` both read them from there, so a rename cannot drift.

Every fetch happens at build time. `src/lib/contentful.ts` is the only module
that talks to Contentful, and it falls back to `src/lib/fallback-content.ts`
when the space is absent or empty — which is what lets the site build with no
credentials at all. A production build sets `REQUIRE_CMS_CONTENT=true` and
throws instead of falling back.

Raw Contentful shapes stop at `contentful-map.ts`. Templates see the types in
`content-types.ts` and never an entry. The one exception is `cmsId`, which
exists so `editable()` in `src/lib/preview.ts` can mark a DOM element as a
field for Contentful's inspector mode.

### Components

Only the pieces that have had a design pass are components: the home hero,
the illustration gallery and lightbox, the coming-soon sections, the side nav,
the Site lab and `Icon`. Everything still a wireframe stays plain HTML in its
route file, because a wireframe factored into reusable pieces has already
started making layout decisions. README's "Home hero" section describes how
the designed pieces fit together.

### Styling

One stylesheet, `src/styles/wireframe.css`: dashed boxes, a monospace face, and
enough layout to describe a grid of sets and a row of slides. It is scaffolding
with an expiry date and is deleted when the design round starts, so the old rules
about tokens and no hardcoded values do not apply to it — do not reintroduce a
token layer on top of it.

Tailwind is still a dependency and still registered in `astro.config.mjs`, but no
stylesheet imports it, so it emits nothing. `lib/theme.ts` (the CMS palette →
`<style>` bridge) is kept and not rendered. Both come back with the design.

### Infrastructure

Seven CDK stacks in `infra/` (the mail stack only with `signupNotifyEmail`). The site stacks declare themselves only when
`zoneName`, `hostedZoneId` and `certificateArn` are all in context, so the app
still synthesises with none of them set. All three exist, the certificate is
`ISSUED`, the domain is delegated to Route 53 and everything is deployed.

**The apex is this site** since 2026-12-11, showing the coming-soon page
(`PUBLIC_COMING_SOON`). Cole's Adobe Portfolio used to hold `coleanderson.nz`, and
handing the apex back to an external host is one repository variable,
`EXTERNAL_APEX_IPS`. Read "Who serves the apex" in `infra/README.md` before
touching the apex records, the AAAA absence or the stack dependency, each of
which fails quietly if got wrong. Taking the apex back from an external host
needs `cdk destroy ColeAndersonExternalDns` first: `deploy --all` never deletes
a stack that has left the app, and its A records block the alias.

Read `infra/README.md` before changing anything there — `PRICE_CLASS_ALL`, the
real-404 behaviour, the OIDC provider import and the role-name suffixes each
exist for a reason recorded in it.

### Comments

The existing "why" comments are load-bearing — most record something that failed
silently. Leave them. New ones are for the same thing: a gotcha, a constraint
that is not visible from the code, a decision that looks arbitrary and is not.
Ordinary code gets none.

## Environment variables

```
CONTENTFUL_SPACE_ID             # Cole owns the space
CONTENTFUL_ENVIRONMENT          # master
CONTENTFUL_DELIVERY_TOKEN       # published entries
CONTENTFUL_PREVIEW_TOKEN        # drafts, test environment only
CONTENTFUL_USE_PREVIEW          # 'true' renders drafts; never true in production
CONTENTFUL_MANAGEMENT_TOKEN     # migrations only
REQUIRE_CMS_CONTENT             # 'true' fails the build on placeholder content
PUBLIC_SITE_URL                 # canonical origin for this build
PUBLIC_NOINDEX                  # 'true' noindexes every page (test only)
PUBLIC_COMING_SOON              # 'true' builds the coming-soon site (prod default)
PUBLIC_SIGNUP_ENDPOINT          # same-origin path for the notify-me form; unset hides it
```

## The domain

`coleanderson.nz`, registered at domainsdirect.nz. No code path reads it from
this repo: `deploy.yml` reads the `SITE_DOMAIN` repository variable and the CDK
stacks read `zoneName` from context. Do not write the domain into the code to
"fix" a build or a stack that will not synthesise without it.

## Not decided yet

- **The design, entirely.** No palette in use, no typeface, no scale, no grid.
  Cole's five palette values survive in `docs/design/brief.md` and in
  `lib/theme.ts`'s plumbing, not on the page.
- **The structure's open questions**, listed in `docs/design/wireframe.md` — URL
  shape for a piece, whether the featured wheel lives on `/` or `/design`, what
  "enough" featured work means, and the missing `photoSet` content type.
