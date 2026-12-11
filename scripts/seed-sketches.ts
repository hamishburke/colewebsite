#!/usr/bin/env tsx
/**
 * Uploads the sketches bundled with the site (src/assets/hero_*.svg) to
 * Contentful as Sketch entries, published, so the space starts with what the
 * site already shows. Run once after `pnpm cf:migrate` has created the type.
 *
 *   pnpm cf:seed-sketches -- --env test     # rehearse
 *   pnpm cf:seed-sketches -- --yes          # master
 *
 * Idempotent: a slug that already has an entry is skipped, so a second run, or a
 * run after Cole has added his own, uploads nothing twice. Slugs are the file
 * numbers, which keeps every /illustrations/N link working.
 */
import path from 'node:path';
import { readdir, readFile } from 'node:fs/promises';
import { createClient } from 'contentful-management';
import { CMS_LOCALE, CONTENT_TYPE } from '../src/lib/content-model';

const here = import.meta.dirname;
const assets = path.resolve(here, '../src/assets');
try {
  process.loadEnvFile(path.resolve(here, '../.env'));
} catch {
  // No .env: the variables may already be exported.
}

/** The labels Cole drew on them, where there is one. */
const TITLES: Record<string, string> = {
  '2': 'W 19',
  '3': '03',
  '4': 'T 03',
  '5': 'T 01 (flower)',
  '6': 'T 17',
};
/** The flower leads: it takes over from the homepage intro. Same as hero.ts. */
const FIRST = '5';

const argv = process.argv.slice(2);
const envIndex = argv.indexOf('--env');
const environmentId = envIndex >= 0 ? argv[envIndex + 1]! : 'master';
const spaceId = process.env.CONTENTFUL_SPACE_ID;
const accessToken = process.env.CONTENTFUL_MANAGEMENT_TOKEN;

if (!spaceId || !accessToken) {
  console.error('Set CONTENTFUL_SPACE_ID and CONTENTFUL_MANAGEMENT_TOKEN in .env.');
  process.exit(1);
}
if (environmentId === 'master' && !argv.includes('--yes')) {
  console.error('Refusing to write to master without --yes.');
  process.exit(1);
}

const l = <T>(value: T) => ({ [CMS_LOCALE]: value });
const say = (line: string) => process.stdout.write(`${line}\n`);

const slugs = (await readdir(assets))
  .map((file) => /^hero_(\d+)\.svg$/.exec(file)?.[1])
  .filter((slug): slug is string => slug !== undefined)
  .sort((a, b) => Number(b === FIRST) - Number(a === FIRST) || Number(a) - Number(b));

const client = createClient({ accessToken }, { type: 'legacy' });
const environment = await (await client.getSpace(spaceId)).getEnvironment(environmentId);

for (const [index, slug] of slugs.entries()) {
  const existing = await environment.getEntries({
    content_type: CONTENT_TYPE.sketch,
    'fields.slug': slug,
    limit: 1,
  });
  if (existing.items.length > 0) {
    say(`skip  ${slug}: already in Contentful`);
    continue;
  }
  const title = TITLES[slug] ?? `Sketch ${slug}`;
  const asset = await environment.createAssetFromFiles({
    fields: {
      title: l(title),
      description: l(`Sketch ${title} by Cole Anderson`),
      file: l({
        contentType: 'image/svg+xml',
        fileName: `sketch-${slug}.svg`,
        file: await readFile(path.join(assets, `hero_${slug}.svg`), 'utf8'),
      }),
    },
  });
  const processed = await asset.processForAllLocales();
  await processed.publish();
  const entry = await environment.createEntry(CONTENT_TYPE.sketch, {
    fields: {
      title: l(title),
      slug: l(slug),
      drawing: l({ sys: { type: 'Link', linkType: 'Asset', id: processed.sys.id } }),
      order: l((index + 1) * 10),
    },
  });
  await entry.publish();
  say(`added ${slug}: ${title}, order ${(index + 1) * 10}`);
}
say(`\nDone. ${environmentId} has every bundled sketch.`);
