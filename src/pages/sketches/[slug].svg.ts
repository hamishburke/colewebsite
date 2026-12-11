import type { APIRoute, GetStaticPaths } from 'astro';
import { getSketches } from '~/lib/contentful';

/*
 * A same-origin copy of each Contentful sketch, made at build time. The site
 * draws sketches as CSS masks, and a mask image is fetched with CORS: pointing
 * it at the asset CDN would depend on that CDN's headers and on the CSP, and a
 * failure there shows nothing at all rather than an error.
 */
export const getStaticPaths = (async () =>
  (await getSketches()).flatMap((sketch) =>
    sketch.source
      ? [{ params: { slug: sketch.slug }, props: { source: sketch.source } }]
      : [],
  )) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const source = (props as { source: string }).source;
  const response = await fetch(source);
  if (!response.ok)
    throw new Error(`Could not copy sketch ${source}: HTTP ${response.status}`);
  return new Response(await response.text(), {
    headers: { 'Content-Type': 'image/svg+xml' },
  });
};
