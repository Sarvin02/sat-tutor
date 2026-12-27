import assert from 'node:assert/strict';
import test from 'node:test';
import { pieces } from '../src/lib/text.js';

const math = (text) => [...pieces(text)].map((m) => (m[3] ?? m[4] ?? m[9])?.trim()).filter(Boolean);

test('math is found with or without spaces inside the dollar signs', () => {
  assert.deepEqual(math('given by $ y = ax^2 + bx + c $, follow'), ['y = ax^2 + bx + c']);
  assert.deepEqual(math('coefficients: $ a $, $ b $, and $ c $.'), ['a', 'b', 'c']);
  assert.deepEqual(math(String.raw`$ x = -\frac{b}{2a} $.`), [String.raw`x = -\frac{b}{2a}`]);
  assert.deepEqual(math('Substitute $ x $ back in to find $ y $.'), ['x', 'y']);
  assert.deepEqual(math('Solve $3x + 7 = 22$ for $x$.'), ['3x + 7 = 22', 'x']);
  assert.deepEqual(math('$x = 2 $ and $ y = 3$'), ['x = 2', 'y = 3']);
  assert.deepEqual(math(String.raw`$ \text{total cost} = 5n $`), [String.raw`\text{total cost} = 5n`]);
});

test('prices stay as text', () => {
  for (const text of ['$5 and $10', 'It costs $5, or $ 10 for two.', 'from $ 5 to $ 10', 'pay 5 $ and 10 $ more', '$5', 'a $20 shirt and a $ sign', '$ 5 - $ 10']) {
    assert.deepEqual(math(text), [], text);
  }
  assert.deepEqual(math('It costs $5 when $ x = 2 $.'), ['x = 2']);
  assert.deepEqual(math(String.raw`\$5 when $ n $ is 1`), ['n']);
});
