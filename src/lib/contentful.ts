/**
 * Contentful access. All calls happen at build time; nothing here ships to the
 * browser. Falls back to placeholder content while the space does not exist yet.
 */
import { createClient, type ContentfulClientApi } from 'contentful';
import { CONTENT_TYPE, TIER } from './content-model';
import type { About, Project, SiteSettings, Sketch } from './content-types';
import { toAbout, toProject, toSiteSettings, toSketch } from './contentful-map';
import { BUNDLED_SKETCHES } from './hero';
import { DEFAULT_SETTINGS, FALLBACK_ABOUT, FALLBACK_PROJECTS } from './fallback-content';
import { SITE } from './site';

const space = import.meta.env.CONTENTFUL_SPACE_ID;
const usePreview = import.meta.env.CONTENTFUL_USE_PREVIEW === 'true';
const token = usePreview
  ? import.meta.env.CONTENTFUL_PREVIEW_TOKEN
  : import.meta.env.CONTENTFUL_DELIVERY_TOKEN;

export const isConfigured = Boolean(space && token);

/**
 * Production builds must never ship placeholder text, so empty content is a hard
 * error there. Every other build falls back and warns, which keeps `main` green
 * while the space is still being filled. Set only by the production deploy job.
 */
const requireContent = import.meta.env.REQUIRE_CMS_CONTENT === 'true';

/**
 * The single gate every getter below returns through, so all three ways of
 * ending up with no content are treated alike: absent credentials, a content
 * type that does not exist yet, and a type that exists but holds nothing
 * renderable.
 */
function missing<T>(what: string, fallback: T): T {
  if (requireContent) {
    throw new Error(
      `No published ${what} found in Contentful. A production build will not ` +
        'ship placeholder content.',
    );
  }
  // The unconfigured case announced itself once at module load. Repeating it for
  // every content type only teaches people to scroll past warnings.
  if (isConfigured) {
    console.warn(`[contentful] No ${what} yet — using placeholders.`);
  }
  return fallback;
}

let client: ContentfulClientApi<undefined> | null = null;

if (isConfigured) {
  client = createClient({
    space: space as string,
    accessToken: token as string,
    environment: import.meta.env.CONTENTFUL_ENVIRONMENT ?? 'master',
    host: usePreview ? 'preview.contentful.com' : 'cdn.contentful.com',
  });
} else {
  console.warn(
    '[contentful] No credentials found — building with placeholder content. ' +
      'Set CONTENTFUL_SPACE_ID and a token in .env to use real content.',
  );
}

/**
 * Returns null when the content type does not exist yet, which is the state
 * between creating the space and running the migrations. Callers fall back to
 * placeholders so the site stays buildable through setup. Any other failure
 * throws, because a real outage must not quietly ship a page of bracketed text.
 */
async function fetchEntries(
  contentType: string,
  order?: string,
): Promise<unknown[] | null> {
  if (!client) return null;
  try {
    const response = await client.getEntries({
      content_type: contentType,
      include: 2,
      limit: 200,
      ...(order ? { order: [order] } : {}),
    } as never);
    return response.items as unknown[];
  } catch (error) {
    if (isUnknownContentType(error)) {
      console.warn(
        `[contentful] Content type "${contentType}" does not exist yet — using ` +
          'placeholders. Run: pnpm cf:migrate -- --env ' +
          (import.meta.env.CONTENTFUL_ENVIRONMENT ?? 'master'),
      );
      return null;
    }
    throw error;
  }
}

function isUnknownContentType(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes('unknownContentType') || message.includes('VALIDATION_FAILED');
}

/**
 * Every entry of both tiers, ordered by the CMS field rather than in a template,
 * so Cole controls the order without a deploy. Memoised: the index, every project
 * page and the sitemap all ask for the same list.
 *
 * Play is included — play pieces get real pages and real URLs, which is what
 * makes promoting one a change to `tier` and nothing else. Use `getWork()` for
 * the finished-work index.
 */
let projectsPromise: Promise<Project[]> | null = null;

export function getProjects(): Promise<Project[]> {
  projectsPromise ??= fetchProjects();
  return projectsPromise;
}

async function fetchProjects(): Promise<Project[]> {
  const items = await fetchEntries(CONTENT_TYPE.project, 'fields.order');
  const projects = (items ?? [])
    .map(toProject)
    .filter((project): project is Project => project !== null);
  return projects.length > 0 ? projects : missing('projects', FALLBACK_PROJECTS);
}

/**
 * Finished work — the main index. Play is deliberately absent, which is the whole
 * point of the tier.
 */
export async function getWork(): Promise<Project[]> {
  const projects = await getProjects();
  return projects.filter((project) => project.tier === TIER.project);
}

/** The play section: unfinished things and experiments. */
export async function getPlay(): Promise<Project[]> {
  const projects = await getProjects();
  return projects.filter((project) => project.tier === TIER.play);
}

/**
 * The selected work on the homepage.
 *
 * Play is not filtered out here, and that is deliberate: a featured play piece is
 * a wanted state — see docs/design/brief.md on not everything shown being a
 * finished product. It only reaches the homepage because Cole switched it on.
 * With nothing switched on the fallback shows finished work only, because
 * defaulting play onto the homepage would be a decision nobody made.
 */
export async function getFeaturedProjects(): Promise<Project[]> {
  const projects = await getProjects();
  const featured = projects.filter((project) => project.featured);
  return featured.length > 0 ? featured : getWork();
}

export async function getProject(slug: string): Promise<Project | null> {
  const projects = await getProjects();
  return projects.find((project) => project.slug === slug) ?? null;
}

export async function getAbout(): Promise<About> {
  const items = await fetchEntries(CONTENT_TYPE.about);
  const about = (items ?? []).map(toAbout).find((a): a is About => a !== null);
  return about ?? missing('About entry', FALLBACK_ABOUT);
}

/**
 * Site settings. Read by `BaseLayout` on every page, so the promise is memoised:
 * without it a ten-page build makes ten identical requests for one entry. The
 * cache is per build, and a build is the only lifetime there is.
 */
let settingsPromise: Promise<SiteSettings> | null = null;

export function getSiteSettings(): Promise<SiteSettings> {
  settingsPromise ??= fetchSiteSettings();
  return settingsPromise;
}

async function fetchSiteSettings(): Promise<SiteSettings> {
  const items = await fetchEntries(CONTENT_TYPE.siteSettings);
  const settings = (items ?? [])
    .map(toSiteSettings)
    .find((s): s is SiteSettings => s !== null);

  const found = settings ?? missing('site settings', DEFAULT_SETTINGS);
  // Here rather than in each template: the contact list, /contact, the Markdown
  // twin and the JSON-LD all read these and have to agree.
  const { seo, contact } = found;
  return {
    ...found,
    seo: { ...seo, profiles: seo.profiles.length > 0 ? seo.profiles : SITE.profiles },
    contact: { ...contact, email: contact.email ?? SITE.email },
  };
}

/**
 * The sketches, in Cole's order. Memoised: the homepage, the grid, a page per
 * sketch and the SVG copies all read it.
 *
 * With none in Contentful this falls back to the drawings bundled with the site
 * even in production, unlike every other getter: those are Cole's real work, so
 * shipping them is not shipping placeholder content.
 */
let sketchesPromise: Promise<Sketch[]> | null = null;

export function getSketches(): Promise<Sketch[]> {
  sketchesPromise ??= fetchSketches();
  return sketchesPromise;
}

async function fetchSketches(): Promise<Sketch[]> {
  const items = await fetchEntries(CONTENT_TYPE.sketch, 'fields.order');
  const sketches = (items ?? [])
    .map(toSketch)
    .filter((sketch): sketch is Sketch => sketch !== null);
  if (sketches.length > 0) return sketches;
  if (isConfigured)
    console.warn('[contentful] No sketches yet — using the ones bundled with the site.');
  return BUNDLED_SKETCHES;
}
