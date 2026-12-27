import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULTS, hiddenFrom, layoutFor } from '../src/lib/layout.js';

const known = [...new Set(Object.values(DEFAULTS).flatMap((d) => [...d.main, ...d.side]))];

test('a page with no saved layout, or a broken one, uses the original', () => {
  for (const saved of [undefined, {}, { today: null }, { today: { main: 'x' } }]) assert.deepEqual(layoutFor('today', saved, known), DEFAULTS.today);
  layoutFor('today', {}, known).main.pop();
  assert.equal(DEFAULTS.today.main.length, 4); // the original is never changed
});

test('a saved layout keeps its order and drops unknown or repeated modules', () => {
  const layout = layoutFor('today', { today: { main: ['level', 'gone', 'rose'], side: ['rose', 'streak'] } }, known);
  assert.deepEqual(layout, { main: ['level', 'rose'], side: ['streak'] });
  assert.ok(hiddenFrom(layout, known).includes('plan'));
  assert.ok(!hiddenFrom(layout, known).includes('level'));
});
