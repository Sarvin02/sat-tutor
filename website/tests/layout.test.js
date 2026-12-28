import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULTS, hiddenFrom, layoutFor, layoutKey, THREE } from '../src/lib/layout.js';

const known = [...new Set(Object.values(DEFAULTS).flatMap((d) => [...d.main, ...d.side]))];

test('a page with no saved layout, or a broken one, uses the original', () => {
  for (const saved of [undefined, {}, { today: null }, { today: { main: 'x' } }]) assert.deepEqual(layoutFor('today', saved, known), DEFAULTS.today);
  layoutFor('today', {}, known).main.pop();
  assert.equal(DEFAULTS.today.main.length, 4); // the original is never changed
});

test('a saved layout keeps its order and drops unknown or repeated modules', () => {
  const layout = layoutFor('today', { today: { main: ['level', 'gone', 'rose'], side: ['rose', 'test', 'test'] } }, known);
  assert.deepEqual(layout, { main: ['level', 'rose'], side: ['test'] });
  assert.ok(hiddenFrom(layout, known).includes('plan'));
  assert.ok(!hiddenFrom(layout, known).includes('level'));
});

test('a wide module saved in the narrow column goes back to the wide one', () => {
  const layout = layoutFor('today', { today: { main: ['streak', 'plan', 'howto'], side: ['rose', 'test', 'activity', 'focus', 'level', 'numbers'] } }, known);
  assert.deepEqual(layout, { main: ['rose', 'streak', 'activity', 'plan', 'howto'], side: ['test', 'focus', 'level', 'numbers'] });
});

test('every original layout keeps wide modules in the wide column', () => {
  for (const page of Object.keys(DEFAULTS)) assert.deepEqual(layoutFor(page, { [page]: DEFAULTS[page] }, known), DEFAULTS[page]);
});

test('three columns are made from the two until the student arranges them', () => {
  const two = { main: ['scores', 'rose', 'activity'], side: ['test', 'level'] };
  assert.deepEqual(layoutFor('today', { today: two }, known, THREE), { main: ['scores', 'activity'], extra: ['rose'], side: ['test', 'level'] });
  const own = { main: ['rose'], extra: ['level'], side: ['test', 'mastery'] };
  const saved = { today: two, [layoutKey('today', THREE)]: own };
  assert.deepEqual(layoutFor('today', saved, known, THREE), { main: ['rose', 'mastery'], extra: ['level'], side: ['test'] });
  assert.deepEqual(layoutFor('today', saved, known), two);
});
