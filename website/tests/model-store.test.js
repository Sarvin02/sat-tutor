import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import { deleteModel, downloadFile, openFile, writeRecord } from '../src/ai/model-store.js';
import { MODELS, modelsFor } from '../src/ai/models.js';

const URL_ = 'https://models.test/big.onnx';
const DATA = Uint8Array.from({ length: 1000 }, (_, i) => i % 251);
const options = { pieceSize: 300, waits: [0, 0] };
let saved;
let requests;

beforeEach(() => {
  saved = new Map();
  requests = [];
  const cache = {
    match: async (k) => saved.get(k)?.clone(),
    put: async (k, v) => void saved.set(k, v),
    delete: async (k) => saved.delete(k),
  };
  globalThis.caches = { open: async () => cache };
});

/** A pretend model server. `before(n)` runs ahead of request n and may throw or return a reply. */
function serve({ data = DATA, etag = 'v1', before = () => {} } = {}) {
  globalThis.fetch = async (_, { headers }) => {
    const [start, end] = headers.Range.match(/\d+/g).map(Number);
    requests.push(start);
    const special = before(requests.length);
    if (special) return special;
    return new Response(data.slice(start, end + 1), {
      status: 206,
      headers: { 'content-range': `bytes ${start}-${end}/${data.length}`, etag },
    });
  };
}
const contents = async () => new Uint8Array(await (await openFile(URL_)).arrayBuffer());

test('a file is saved in pieces and reads back whole', async () => {
  serve();
  const seen = [];
  assert.equal(await downloadFile(URL_, { ...options, onProgress: (n) => seen.push(n) }), 1000);
  assert.deepEqual(requests, [0, 300, 600, 900]);
  assert.deepEqual(await contents(), DATA);
  assert.equal(seen.at(-1), 1000);
  await downloadFile(URL_, options);
  assert.equal(requests.length, 4); // nothing fetched twice
});

test('a stopped download carries on where it left off', async () => {
  const stop = new AbortController();
  serve({ before: (n) => { if (n === 3) { stop.abort(new Error('paused')); throw new Error('x'); } } });
  await assert.rejects(downloadFile(URL_, { ...options, signal: stop.signal }), /paused/);
  assert.equal(await openFile(URL_), undefined); // half a file is never handed out
  requests = [];
  serve();
  await downloadFile(URL_, options);
  assert.deepEqual(requests, [600, 900]);
  assert.deepEqual(await contents(), DATA);
});

test('dropped connections and short replies are retried, missing files are not', async () => {
  serve({
    before: (n) => {
      if (n === 1) throw new TypeError('network');
      if (n === 3) return new Response(DATA.slice(300, 350), { status: 206, headers: { 'content-range': 'bytes 300-599/1000', etag: 'v1' } });
    },
  });
  await downloadFile(URL_, options);
  assert.deepEqual(await contents(), DATA);

  requests = [];
  serve({ before: () => new Response('', { status: 404 }) });
  await assert.rejects(downloadFile('https://models.test/none', options), /404/);
  assert.equal(requests.length, 1);
});

test('if the file changes on the server, old pieces are thrown away', async () => {
  serve({ before: (n) => { if (n > 2) throw new TypeError('network'); } });
  await assert.rejects(downloadFile(URL_, options));
  const updated = DATA.map((x) => x ^ 1);
  serve({ data: updated, etag: 'v2' });
  await downloadFile(URL_, options);
  assert.deepEqual(await contents(), updated);
});

test('servers that send the whole file at once still work', async () => {
  serve({ before: () => new Response(DATA, { status: 200, headers: { 'content-length': '1000' } }) });
  await downloadFile(URL_, options);
  assert.deepEqual(await contents(), DATA);
});

test('deleting a model leaves nothing behind', async () => {
  serve();
  await downloadFile(URL_, options);
  await writeRecord(MODELS[0], { files: [URL_], bytes: 1000, complete: true });
  await deleteModel(MODELS[0]);
  assert.equal(saved.size, 0);
});

test('computers without 16-bit math are only offered formats they can run', () => {
  assert.equal(modelsFor({ halfPrecision: true }).length, MODELS.length);
  assert.ok(modelsFor({ halfPrecision: false }).every((m) => m.dtype === 'q4'));
});
