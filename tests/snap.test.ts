import assert from 'node:assert/strict';
import { test } from 'node:test';
import { snapTarget } from '../src/lib/snap';

const points = [0, 1000, 2000];

test('a small nudge returns and a real move carries on, both ways', () => {
  assert.equal(snapTarget(points, 40, 0, 0.08), 0);
  assert.equal(snapTarget(points, 100, 0, 0.08), 1000);
  assert.equal(snapTarget(points, 960, 1000, 0.08), 1000);
  assert.equal(snapTarget(points, 900, 1000, 0.08), 0);
});

test('a long scroll rests at the section it reached, and the ends hold', () => {
  assert.equal(snapTarget(points, 1500, 0, 0.08), 2000);
  assert.equal(snapTarget(points, 2300, 1000, 0.08), 2000);
  assert.equal(snapTarget(points, 0, 1000, 0.08), 0);
  assert.equal(snapTarget([], 100, 0, 0.08), undefined);
});
