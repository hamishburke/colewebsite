/**
 * Sketch — one drawing in the homepage rotation and the illustrations grid.
 *
 * The drawing is an asset rather than an upload into a rich-text field so the
 * build can copy the SVG to the site's own origin (src/pages/sketches/). It must
 * be an SVG: the site draws it as a mask in its own ink colour, and
 * contentful-map.ts skips anything else with a warning, because Contentful can
 * only narrow an asset field to "images".
 */
import type { MigrationFunction } from 'contentful-migration';
import { CONTENT_TYPE, LIMIT, SLUG_MESSAGE, SLUG_PATTERN } from '~/lib/content-model';

const definition: MigrationFunction = (migration) => {
  const sketch = migration.createContentType(CONTENT_TYPE.sketch, {
    name: 'Sketch',
    description:
      'A drawing for the homepage and the illustrations page. The site shows ' +
      'them in the order of the “Order” field.',
  });

  sketch.createField('title', {
    name: 'Title',
    type: 'Symbol',
    required: true,
    validations: [{ size: { max: LIMIT.sketchTitle } }],
  });
  sketch.changeFieldControl('title', 'builtin', 'singleLine', {
    helpText:
      'What you call it, e.g. T 01. Only so you can find it here; the site ' +
      'numbers sketches by their order.',
  });

  sketch.createField('slug', {
    name: 'Web address',
    type: 'Symbol',
    required: true,
    validations: [
      { unique: true },
      { regexp: { pattern: SLUG_PATTERN }, message: SLUG_MESSAGE },
    ],
  });
  sketch.changeFieldControl('slug', 'builtin', 'slugEditor', {
    helpText:
      'The end of its web address: /illustrations/your-slug-here. Lowercase words ' +
      'or numbers joined by hyphens. Changing it later breaks links people have.',
  });

  sketch.createField('drawing', {
    name: 'Drawing',
    type: 'Link',
    linkType: 'Asset',
    required: true,
    validations: [{ linkMimetypeGroup: ['image'] }],
  });
  sketch.changeFieldControl('drawing', 'builtin', 'assetLinkEditor', {
    helpText:
      'An SVG, drawn in black on transparent. The site recolours it, so the ' +
      'colour you draw in does not matter. Anything other than an SVG is left ' +
      'off the site.',
  });

  sketch.createField('order', { name: 'Order', type: 'Integer' });
  sketch.changeFieldControl('order', 'builtin', 'numberEditor', {
    helpText:
      'Lower numbers first. The first sketch takes over from the flower that ' +
      'opens the homepage, so keep the flower (T 01) at the front.',
  });

  sketch.displayField('title');
};

export default definition;
