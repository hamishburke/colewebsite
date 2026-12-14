/**
 * Maps raw Contentful entries onto the types in content-types.ts.
 *
 * Every Contentful-shaped object is confined to this file, so templates never
 * see a CMS shape and swapping CMS later touches one module. The field ids below
 * must stay in step with the definitions in migrations/definitions/.
 */
import { HEX_REGEX, SLUG_REGEX, TIER, type Tier } from './content-model';
import type {
  About,
  ImageAsset,
  ProcessNote,
  Project,
  SiteSettings,
  SiteTheme,
  Sketch,
} from './content-types';

/** Minimal shapes for what we actually read, rather than the SDK's full generics. */
interface RawAsset {
  fields?: {
    title?: string;
    description?: string;
    file?: {
      url?: string;
      contentType?: string;
      details?: { image?: { width?: number; height?: number } };
    };
  };
}

interface RawEntry<F> {
  sys: { id: string };
  fields: F;
}

/** Contentful returns protocol-relative asset URLs. */
export function toImage(asset: unknown): ImageAsset | null {
  const raw = asset as RawAsset | undefined;
  const file = raw?.fields?.file;
  const url = file?.url;
  const width = file?.details?.image?.width;
  const height = file?.details?.image?.height;

  if (!url || !width || !height) return null;

  return {
    url: absolute(url),
    width,
    height,
    // Description is the alt text field in Contentful's asset editor. Falling
    // back to the title beats an empty alt on a portfolio of visual work.
    alt: raw?.fields?.description ?? raw?.fields?.title ?? '',
  };
}

/**
 * A non-image asset — the CV. `toImage` refuses it, and rightly: there are no
 * pixel dimensions to read, so everything that renders one would be guessing.
 */
export function toFileUrl(asset: unknown): string | null {
  const url = (asset as RawAsset | undefined)?.fields?.file?.url;
  return url ? absolute(url) : null;
}

function absolute(url: string): string {
  return url.startsWith('//') ? `https:${url}` : url;
}

/** Long-text fields hold the whole description; blank lines separate paragraphs. */
export function toParagraphs(text: unknown): string[] {
  if (typeof text !== 'string') return [];
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
}

function toStrings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === 'string')
    : [];
}

/** Empty strings are how Contentful reports a field someone cleared. */
function orNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

/**
 * A theme colour, or null.
 *
 * Rejecting here is what makes the `<style>` block in BaseLayout safe: the value
 * is interpolated into a stylesheet, so anything holding a `}` or a `</style>`
 * would silently take the styling off every page. Null falls back to the value in
 * tokens.css, which is a working colour — so a bad hex costs Cole his change and
 * nothing else.
 */
function toHexColour(value: unknown, slot: string): string | null {
  const hex = orNull(value);
  if (hex === null) return null;

  if (!HEX_REGEX.test(hex)) {
    console.warn(
      `[contentful] Ignoring site settings colour "${slot}" — ${JSON.stringify(hex)} ` +
        'is not a hex colour. Write it as #0F5C8C.',
    );
    return null;
  }
  return hex;
}

/**
 * Contentful validates on write and never revisits an entry published before a
 * rule arrived, so the same rule is checked again here. Rejecting at this point
 * means one unusable entry drops out with a warning naming it, rather than
 * taking the whole build down with `TypeError: Missing parameter: slug` from
 * Astro's router, which names nothing.
 *
 * Production still refuses to ship, because dropping every entry of a type
 * routes through `missing()` in contentful.ts.
 */
function usableSlug(slug: unknown, title: unknown, kind: string): slug is string {
  if (typeof slug !== 'string' || !SLUG_REGEX.test(slug)) {
    console.warn(
      `[contentful] Skipping ${kind} "${String(title)}" — slug ${JSON.stringify(slug)} ` +
        'is not a URL segment. Use lower-case words separated by hyphens.',
    );
    return false;
  }
  return true;
}

interface NoteFields {
  image?: unknown;
  caption?: string;
  date?: string;
}

/**
 * A note with no usable image is dropped rather than rendered captionless — the
 * picture is the point of a process note.
 */
export function toProcessNote(entry: unknown): ProcessNote | null {
  const raw = entry as RawEntry<NoteFields> | undefined;
  const image = toImage(raw?.fields?.image);
  const caption = orNull(raw?.fields?.caption);
  if (!raw || !image || !caption) return null;

  return { cmsId: raw.sys.id, image, caption, date: orNull(raw.fields.date) };
}

/**
 * Anything unset reads as a project. The field arrived after entries already
 * existed, and those entries are projects — see the comment on `tier` in
 * migrations/definitions/01-project.ts.
 */
function toTier(value: unknown): Tier {
  return value === TIER.play ? TIER.play : TIER.project;
}

interface ProjectFields {
  title?: string;
  slug?: string;
  body?: string;
  tier?: string;
  tags?: unknown[];
  cover?: unknown;
  gallery?: unknown[];
  process?: unknown[];
  shareImage?: unknown;
  metaDescription?: string;
  featured?: boolean;
  order?: number;
}

export function toProject(entry: unknown): Project | null {
  const raw = entry as RawEntry<ProjectFields> | undefined;
  const fields = raw?.fields;
  if (!raw || !fields?.title) return null;
  if (!usableSlug(fields.slug, fields.title, 'project')) return null;

  return {
    cmsId: raw.sys.id,
    slug: fields.slug,
    title: fields.title,
    body: toParagraphs(fields.body),
    tier: toTier(fields.tier),
    tags: toStrings(fields.tags),
    cover: toImage(fields.cover),
    gallery: (fields.gallery ?? [])
      .map(toImage)
      .filter((image): image is ImageAsset => image !== null),
    process: (fields.process ?? [])
      .map(toProcessNote)
      .filter((note): note is ProcessNote => note !== null),
    shareImage: toImage(fields.shareImage),
    metaDescription: orNull(fields.metaDescription),
    featured: fields.featured === true,
    order: fields.order ?? 0,
  };
}

interface AboutFields {
  body?: string;
  portrait?: unknown;
  email?: string;
}

export function toAbout(entry: unknown): About | null {
  const raw = entry as RawEntry<AboutFields> | undefined;
  if (!raw?.fields) return null;

  const body = toParagraphs(raw.fields.body);
  if (body.length === 0) return null;

  return {
    cmsId: raw.sys.id,
    body,
    portrait: toImage(raw.fields.portrait),
    email: orNull(raw.fields.email),
  };
}

interface SiteSettingsFields {
  bio?: string;
  metaDescription?: string;
  shareImage?: unknown;
  jobTitle?: string;
  profiles?: unknown[];
  contactEmail?: string;
  contactPhone?: string;
  cv?: unknown;
  copyright?: string;
  comingSoonMessage?: string;
  portfolioUrl?: string;
  colourGround?: string;
  colourInk?: string;
  colourAccent?: string;
  colourAccentDeep?: string;
  colourAccentWarm?: string;
}

function toSiteTheme(fields: SiteSettingsFields): SiteTheme {
  return {
    ground: toHexColour(fields.colourGround, 'colourGround'),
    ink: toHexColour(fields.colourInk, 'colourInk'),
    accent: toHexColour(fields.colourAccent, 'colourAccent'),
    accentDeep: toHexColour(fields.colourAccentDeep, 'colourAccentDeep'),
    accentWarm: toHexColour(fields.colourAccentWarm, 'colourAccentWarm'),
  };
}

export function toSiteSettings(entry: unknown): SiteSettings | null {
  const raw = entry as RawEntry<SiteSettingsFields> | undefined;
  if (!raw?.fields) return null;

  return {
    cmsId: raw.sys.id,
    bio: orNull(raw.fields.bio),
    seo: {
      description: orNull(raw.fields.metaDescription),
      shareImage: toImage(raw.fields.shareImage),
      jobTitle: orNull(raw.fields.jobTitle),
      profiles: toProfiles(raw.fields.profiles),
    },
    contact: {
      email: orNull(raw.fields.contactEmail),
      phone: orNull(raw.fields.contactPhone),
      cvUrl: toFileUrl(raw.fields.cv),
    },
    copyright: orNull(raw.fields.copyright),
    comingSoon: {
      message: orNull(raw.fields.comingSoonMessage),
      portfolioUrl: toHttpsUrl(raw.fields.portfolioUrl),
    },
    theme: toSiteTheme(raw.fields),
  };
}

/**
 * Each profile becomes an href and a `new URL()` in ContactSection, so one that is
 * not a URL took the whole production build down with "Invalid URL", naming no
 * field. The field is a free tag editor, and "instagram.com/cole" is the likely
 * slip: a missing scheme gets https, anything else is dropped with a warning.
 */
function toProfiles(value: unknown): string[] {
  return toStrings(value).flatMap((text) => {
    const trimmed = text.trim();
    if (!trimmed) return [];
    const candidate = /^[a-z][a-z\d+.-]*:/i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    try {
      const url = new URL(candidate);
      if (
        (url.protocol === 'https:' || url.protocol === 'http:') &&
        url.hostname.includes('.')
      )
        return [url.href];
    } catch {
      // Reported below.
    }
    console.warn(
      `[contentful] Ignoring profile link ${JSON.stringify(text)} — it is not a web address.`,
    );
    return [];
  });
}

/** Rendered as an href, so anything but an https URL is dropped, not linked. */
function toHttpsUrl(value: unknown): string | null {
  const text = orNull(value);
  if (!text) return null;
  try {
    return new URL(text).protocol === 'https:' ? text : null;
  } catch {
    return null;
  }
}

interface SketchFields {
  title?: string;
  slug?: string;
  drawing?: unknown;
}

/**
 * A sketch is drawn as a CSS mask in the site's ink, so it has to be an SVG:
 * a JPEG would mask as a solid rectangle. Contentful can only limit the field
 * to images, so the rest is checked here and the entry skipped with a warning.
 */
export function toSketch(entry: unknown): Sketch | null {
  const raw = entry as RawEntry<SketchFields> | undefined;
  const fields = raw?.fields;
  if (!raw || !fields?.title) return null;
  if (!usableSlug(fields.slug, fields.title, 'sketch')) return null;
  const file = (fields.drawing as RawAsset | undefined)?.fields?.file;
  if (!file?.url || file.contentType !== 'image/svg+xml') {
    console.warn(
      `[contentful] Skipping sketch "${fields.title}" — its drawing is ` +
        `${file?.contentType ?? 'missing'}, not an SVG.`,
    );
    return null;
  }
  return {
    cmsId: raw.sys.id,
    slug: fields.slug,
    title: fields.title,
    url: `/sketches/${fields.slug}.svg`,
    source: absolute(file.url),
  };
}
