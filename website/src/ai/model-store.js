// Downloads model files and keeps them in the browser's Cache Storage.
//
// A model is one file of a gigabyte or more. A normal download that drops at 90% starts again
// from zero, which is miserable on slow Wi-Fi. So files are fetched and saved in 32 MB pieces,
// and a stopped download carries on from the last finished piece.
const CACHE = 'sat-coach-models';
export const PIECE = 32 * 1024 * 1024;
const RETRY_WAITS = [1000, 3000, 8000];

const pieceKey = (url, i) => `${url}?piece=${i}`;
const infoKey = (url) => `${url}?info`;

async function readInfo(cache, url) {
  return (await (await cache.match(infoKey(url)))?.json()) ?? null;
}
const writeInfo = (cache, url, info) => cache.put(infoKey(url), new Response(JSON.stringify(info)));

async function forget(cache, url, info) {
  for (let i = 0; i < (info?.pieces ?? 0); i++) await cache.delete(pieceKey(url, i));
  await cache.delete(infoKey(url));
}

const pause = (ms, signal) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => (clearTimeout(timer), reject(signal.reason)), { once: true });
  });

/** Reads up to `size` bytes, reporting each bit as it lands. */
async function readPiece(reader, size, leftover, onBytes) {
  const piece = new Uint8Array(size);
  let filled = 0;
  let extra = leftover;
  while (filled < size) {
    let chunk = extra;
    extra = null;
    if (!chunk) {
      const { done, value } = await reader.read();
      if (done) break;
      chunk = value;
      onBytes(chunk.length);
    }
    const take = Math.min(chunk.length, size - filled);
    piece.set(chunk.subarray(0, take), filled);
    filled += take;
    if (take < chunk.length) extra = chunk.subarray(take);
  }
  return { piece: piece.subarray(0, filled), extra };
}

/**
 * Downloads one file, skipping pieces already saved.
 * @param onProgress called with (bytes so far, total bytes)
 */
export async function downloadFile(url, { onProgress = () => {}, signal, waits = RETRY_WAITS, pieceSize = PIECE } = {}) {
  const cache = await caches.open(CACHE);
  let info = await readInfo(cache, url);
  let failures = 0;

  while (!info?.done) {
    const have = info?.pieces ?? 0;
    const start = have * pieceSize;
    let received = 0;
    const onBytes = (n) => {
      received += n;
      onProgress(start + received, info.size);
    };
    try {
      const response = await fetch(url, { headers: { Range: `bytes=${start}-${start + pieceSize - 1}` }, signal });
      if (response.status === 206) {
        const size = Number(response.headers.get('content-range')?.split('/')[1]);
        if (!size) throw new Error('The server didn’t say how big the file is.');
        const version = response.headers.get('etag');
        if (info && (info.size !== size || (version && info.version && version !== info.version))) {
          // The file changed on the server. Old and new pieces must not be mixed.
          await response.body.cancel();
          await forget(cache, url, info);
          info = null;
          continue;
        }
        info ??= { size, version, pieces: 0, done: false };
        const { piece } = await readPiece(response.body.getReader(), pieceSize, null, onBytes);
        if (piece.length !== Math.min(pieceSize, size - start)) throw new TypeError('The connection dropped.');
        await cache.put(pieceKey(url, have), new Response(piece));
      } else if (response.status === 200) {
        // This server can't send part of a file, so take it in one go, still saving in pieces.
        await forget(cache, url, info);
        info = { size: Number(response.headers.get('content-length')) || 0, version: null, pieces: 0, done: false };
        const reader = response.body.getReader();
        let extra = null;
        let total = 0;
        received = -start;
        for (;;) {
          const read = await readPiece(reader, pieceSize, extra, onBytes);
          extra = read.extra;
          if (!read.piece.length) break;
          await cache.put(pieceKey(url, info.pieces++), new Response(read.piece));
          total += read.piece.length;
        }
        // Compressed responses report the squeezed size, so only trust it when nothing was squeezed.
        if (info.size && !response.headers.get('content-encoding') && total < info.size) {
          await forget(cache, url, info);
          info = null;
          throw new TypeError('The connection dropped.');
        }
        await writeInfo(cache, url, (info = { ...info, size: total, done: true }));
        break;
      } else {
        const error = new Error(`The model server answered with error ${response.status}.`);
        error.final = response.status < 500 && response.status !== 429;
        throw error;
      }
      const pieces = have + 1;
      info = { ...info, pieces, done: pieces * pieceSize >= info.size };
      await writeInfo(cache, url, info);
      failures = 0;
    } catch (error) {
      if (signal?.aborted) throw signal.reason;
      if (error.final || error.name === 'QuotaExceededError' || failures >= waits.length) throw error;
      await pause(waits[failures++], signal);
    }
  }
  onProgress(info.size, info.size);
  return info.size;
}

/** Returns a finished file as if it had just been downloaded, or undefined. */
export async function openFile(url) {
  const cache = await caches.open(CACHE);
  const info = await readInfo(cache, url);
  if (!info?.done) return undefined;
  let i = 0;
  const body = new ReadableStream({
    async pull(controller) {
      if (i >= info.pieces) return controller.close();
      const piece = await cache.match(pieceKey(url, i++));
      if (!piece) return controller.error(new Error('Part of the saved model is missing. Delete it and download it again.'));
      controller.enqueue(new Uint8Array(await piece.arrayBuffer()));
    },
  });
  return new Response(body, { headers: { 'content-length': String(info.size) } });
}

/** Reads a finished file into one block of memory, without ever holding a second full copy. */
export async function readFile(url) {
  const response = await openFile(url);
  if (!response) throw new Error('Part of the saved model is missing. Delete it and download it again.');
  const bytes = new Uint8Array(Number(response.headers.get('content-length')));
  let at = 0;
  for (const reader = response.body.getReader(); ; ) {
    const { done, value } = await reader.read();
    if (done) return bytes;
    bytes.set(value, at);
    at += value.length;
  }
}

// ---- Which models are fully saved --------------------------------------------------------

const recordKey = (model) => `https://saved.invalid/${encodeURIComponent(model.id)}/${model.dtype}`;

/** { files, bytes, complete } for a model, or null if nothing has been saved. */
export async function readRecord(model) {
  return (await (await (await caches.open(CACHE)).match(recordKey(model)))?.json()) ?? null;
}
export async function writeRecord(model, record) {
  await (await caches.open(CACHE)).put(recordKey(model), new Response(JSON.stringify(record)));
}
export async function deleteModel(model) {
  const cache = await caches.open(CACHE);
  for (const url of (await readRecord(model))?.files ?? []) await forget(cache, url, await readInfo(cache, url));
  await cache.delete(recordKey(model));
}
