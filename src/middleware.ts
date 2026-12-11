import { defineMiddleware } from 'astro:middleware';
import { isLiveRoute } from '~/lib/flags';

/**
 * Runs while each page is prerendered, before its frontmatter. A hidden route is
 * emitted as a redirect page to `/`, so an old link still lands somewhere and the
 * page's own Contentful fetches never run — which matters because production
 * builds with REQUIRE_CMS_CONTENT and would otherwise fail on WIP content types
 * that no coming-soon page shows.
 */
export const onRequest = defineMiddleware((context, next) => {
  if (!isLiveRoute(context.url.pathname)) return context.redirect('/');
  return next();
});
