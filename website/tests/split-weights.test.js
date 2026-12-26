import assert from 'node:assert/strict';
import test from 'node:test';
import { splitWeights } from '../src/ai/split-weights.js';

// A minimal protobuf writer and reader, so the test doesn't lean on the code it checks.
const text = (s) => [...new TextEncoder().encode(s)];
const num = (n) => (n > 127 ? [(n % 128) | 128, ...num(Math.floor(n / 128))] : [n]);
const msg = (field, body) => [...num(field * 8 + 2), ...num(body.length), ...body];
const int = (field, n) => [...num(field * 8), ...num(n)];

function parse(bytes) {
  const out = [];
  let at = 0;
  const next = () => {
    let value = 0;
    for (let shift = 0; ; shift += 7) {
      const b = bytes[at++];
      value += (b & 127) * 2 ** shift;
      if (b < 128) return value;
    }
  };
  while (at < bytes.length) {
    const tag = next();
    if (tag % 8 === 0) out.push([tag >> 3, next()]);
    else {
      const length = next();
      out.push([tag >> 3, bytes.subarray(at, (at += length))]);
    }
  }
  return out;
}
const all = (message, field) => message.filter(([f]) => f === field).map(([, v]) => v);
const string = (bytes) => new TextDecoder().decode(bytes);

const big = Array.from({ length: 5000 }, (_, i) => (i * 7) % 256);
const small = [1, 2, 3, 4];
const tensor = (name, data) => [...int(1, data.length), ...int(2, 2), ...msg(8, text(name)), ...msg(9, data)];
const model = Uint8Array.from([
  ...int(1, 10), // file version
  ...msg(7, [...msg(1, text('a step')), ...msg(5, tensor('big', big)), ...msg(5, tensor('small', small)), ...msg(2, text('graph'))]),
  ...msg(8, text('after the graph')),
]);

test('large weights become pointers to the same bytes, and everything else is kept', () => {
  const outline = splitWeights(model, 'm.weights');
  assert.ok(outline.length < 400);
  const top = parse(outline);
  assert.deepEqual(top.map(([f]) => f), [1, 7, 8]);
  const graph = parse(all(top, 7)[0]);
  assert.deepEqual(graph.map(([f]) => f), [1, 5, 5, 2]);

  const [first, second] = all(graph, 5).map(parse);
  assert.deepEqual([all(first, 1)[0], all(first, 2)[0], string(all(first, 8)[0])], [5000, 2, 'big']);
  assert.equal(all(first, 9).length, 0);
  assert.equal(all(first, 14)[0], 1);
  const where = Object.fromEntries(all(first, 13).map((e) => parse(e).map(([, v]) => string(v))));
  assert.equal(where.location, 'm.weights');
  const start = Number(where.offset);
  assert.deepEqual([...model.subarray(start, start + Number(where.length))], big);

  assert.deepEqual([...all(second, 9)[0]], small);
  assert.equal(all(second, 14).length, 0);
});

test('a file cut short is reported, not passed on', () => {
  assert.throws(() => splitWeights(model.subarray(0, 3000), 'm.weights'), /damaged/);
});
