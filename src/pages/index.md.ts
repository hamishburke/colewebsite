import type { APIRoute } from 'astro';
import { getSiteSettings } from '~/lib/contentful';
import { COMING_SOON } from '~/lib/flags';
import { SITE } from '~/lib/site';

/**
 * The homepage as Markdown, for agents that send `Accept: text/markdown`. The
 * CloudFront viewer-request function swaps `/` for this file, so it has to say
 * what the HTML says without the hero's furniture.
 */
export const GET: APIRoute = async () => {
  const { bio, contact, seo } = await getSiteSettings();
  const lines = [
    `# ${SITE.name}`,
    '',
    seo.jobTitle ?? SITE.jobTitle,
    '',
    ...(bio ? [bio, ''] : []),
    ...(COMING_SOON
      ? [
          'This site is being built.',
          ...(SITE.temporaryPortfolio
            ? [
                `In the meantime, see the [temporary portfolio](${SITE.temporaryPortfolio}).`,
              ]
            : []),
          '',
        ]
      : []),
    '## Contact',
    '',
    ...(contact.email ? [`- Email: <${contact.email}>`] : []),
    ...(contact.phone ? [`- Phone: ${contact.phone}`] : []),
    ...(contact.cvUrl ? [`- [CV](${contact.cvUrl})`] : []),
    ...seo.profiles.map((profile) => `- <${profile}>`),
    '',
  ];
  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
};
