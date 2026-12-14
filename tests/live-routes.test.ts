import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isLiveRoute } from '../src/lib/live-routes';

test('a full build serves every route', () => {
  assert.equal(isLiveRoute('/design', false), true);
});

test('a coming-soon build serves only the allowlist and what is beneath it', () => {
  for (const path of [
    '/',
    '/index.html',
    '/illustrations/',
    '/illustrations/3',
    '/sketches/3.svg',
  ])
    assert.equal(isLiveRoute(path, true), true, path);
  for (const path of ['/design', '/work/first-project', '/illustrationsx', '/contact'])
    assert.equal(isLiveRoute(path, true), false, path);
});
