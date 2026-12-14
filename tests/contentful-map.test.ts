import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toSiteSettings, toSketch } from '../src/lib/contentful-map';

const settings = (fields: Record<string, unknown>) =>
  toSiteSettings({ sys: { id: 'settings' }, fields });

test('profile links get a scheme when it is missing and are dropped when not a URL', () => {
  const { seo } = settings({
    profiles: [
      'instagram.com/cole',
      'https://vimeo.com/cole',
      'javascript:alert(1)',
      'cole',
    ],
  })!;
  assert.deepEqual(seo.profiles, [
    'https://instagram.com/cole',
    'https://vimeo.com/cole',
  ]);
});

test('portfolio link must be https', () => {
  assert.equal(settings({ portfolioUrl: 'http://x.nz' })!.comingSoon.portfolioUrl, null);
  assert.equal(
    settings({ portfolioUrl: 'https://x.nz/' })!.comingSoon.portfolioUrl,
    'https://x.nz/',
  );
});

test('a theme colour that is not hex is dropped, not interpolated', () => {
  const { theme } = settings({ colourGround: '#0f5c8c', colourInk: 'red}</style>' })!;
  assert.equal(theme.ground, '#0f5c8c');
  assert.equal(theme.ink, null);
});

test('a sketch must be an SVG with a usable slug', () => {
  const drawing = (contentType: string) => ({
    fields: { file: { url: '//assets.ctfassets.net/a.svg', contentType } },
  });
  const entry = (slug: string, contentType = 'image/svg+xml') => ({
    sys: { id: slug },
    fields: { title: 'T', slug, drawing: drawing(contentType) },
  });
  assert.deepEqual(toSketch(entry('flower')), {
    cmsId: 'flower',
    slug: 'flower',
    title: 'T',
    url: '/sketches/flower.svg',
    source: 'https://assets.ctfassets.net/a.svg',
  });
  assert.equal(toSketch(entry('flower', 'image/jpeg')), null);
  assert.equal(toSketch(entry('https://x.nz/flower')), null);
});
