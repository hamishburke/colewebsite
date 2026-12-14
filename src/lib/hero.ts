import type { Sketch } from './content-types';

/** Edit this list to change the homepage's reload-by-reload wording. */
export const HERO_PHRASES = [
  { modifier: 'EXTREMELY', label: 'I am extremely human' },
  { modifier: 'POSITIVELY', label: 'I am positively human' },
  { modifier: 'CERTIFIABLY', label: 'I am certifiably human' },
] as const;

/**
 * The sketches that shipped with the site, used when Contentful has none. They
 * are Cole's real drawings rather than placeholders, so even a production build
 * falls back to them. `pnpm cf:seed-sketches` uploads these same files.
 *
 * Vite emits URLs, not the SVGs in the JS. `hero_3` is served at /illustrations/3.
 */
const bundled = Object.entries(
  import.meta.glob<string>('../assets/hero_*.svg', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
).map(([path, url]): Sketch => {
  const slug = path
    .split('/')
    .pop()!
    .replace(/^hero_|\.svg$/g, '');
  return { cmsId: '', slug, title: `Sketch ${slug}`, url, source: null };
});

/**
 * The first sketch takes over from the landing intro's flower, so the flower
 * (hero_5, T 01) leads and the rest follow in file order.
 */
export const INTRO_SKETCH_SLUG = '5';
export const BUNDLED_SKETCHES: Sketch[] = bundled.sort(
  (a, b) =>
    Number(b.slug === INTRO_SKETCH_SLUG) - Number(a.slug === INTRO_SKETCH_SLUG) ||
    a.slug.localeCompare(b.slug, undefined, { numeric: true }),
);

/** How many sketches ahead of the one showing have their drawing fetched. */
export const SKETCH_LOOKAHEAD = 4;

export const HERO_ROTATION = { interval: 0.3, reducedInterval: 1 } as const;
