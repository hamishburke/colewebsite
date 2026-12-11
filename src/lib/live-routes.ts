/**
 * Kept free of `import.meta.env` so astro.config.mjs can import it for the
 * sitemap filter; src/lib/flags.ts binds it to the build's flag.
 *
 * The only routes a coming-soon build serves. An allowlist rather than a list of
 * routes to hide, so a WIP page added later stays out of production without
 * anyone remembering to add it here. A prefix matches the route and everything
 * beneath it.
 */
export const COMING_SOON_ROUTES = [
  '/',
  '/index.md',
  '/404',
  '/config',
  '/robots.txt',
  '/illustrations',
  // Same-origin copies of the Contentful sketches the homepage and grid draw.
  '/sketches',
];

export function isLiveRoute(pathname: string, comingSoon: boolean): boolean {
  if (!comingSoon) return true;
  const path = pathname.replace(/\/(index\.html)?$/, '') || '/';
  return COMING_SOON_ROUTES.some(
    (route) => path === route || (route !== '/' && path.startsWith(`${route}/`)),
  );
}
