// Separates a model file into a small outline and its weights, in memory.
//
// Why: an ONNX file holds the model's outline (which steps to run) and its weights (over a
// gigabyte of numbers). Given as one file, the engine copies it into WebAssembly memory, then
// copies the weights again while reading it. That memory stops at 4 GB, so a 1.4 GB model runs
// out and fails with "std::bad_alloc". ONNX also lets the outline say "this weight is in another
// file, at this position". Then the engine takes each weight straight from the page's memory to
// the graphics chip. The numbers are not changed, only where the engine reads them from.
//
// ONNX files use the protobuf format: a run of fields, each with a number, a type and a value.
// The field numbers below come from https://github.com/onnx/onnx/blob/main/onnx/onnx.proto
const MODEL_GRAPH = 7;
const GRAPH_INITIALIZER = 5; // one stored weight
const TENSOR_RAW_DATA = 9;
const TENSOR_EXTERNAL_DATA = 13;
const TENSOR_DATA_LOCATION = 14;
const EXTERNAL = 1;
const BYTES = 2; // the protobuf type for text, raw bytes and nested messages
const KEEP_INLINE = 1024; // the engine needs tiny values, such as shapes, in the outline itself

const text = new TextEncoder();

function readNumber(bytes, at) {
  let value = 0;
  let scale = 1;
  for (;;) {
    const byte = bytes[at++];
    if (byte === undefined) throw new Error('The model file is damaged.');
    value += (byte & 127) * scale; // not "<<", which breaks past 2 GB
    if (byte < 128) return [value, at];
    scale *= 128;
  }
}

function writeNumber(value) {
  const out = [];
  while (value > 127) {
    out.push((value % 128) | 128);
    value = Math.floor(value / 128);
  }
  return Uint8Array.from([...out, value]);
}

/** Walks the fields between two positions: where each starts, where its value starts, and its end. */
function* fields(bytes, from, to) {
  let at = from;
  while (at < to) {
    const start = at;
    let tag;
    [tag, at] = readNumber(bytes, at);
    const type = tag % 8;
    let value = at;
    if (type === 0) [, at] = readNumber(bytes, at);
    else if (type === 1) at += 8;
    else if (type === 5) at += 4;
    else if (type === BYTES) {
      let length;
      [length, value] = readNumber(bytes, at);
      at = value + length;
    } else throw new Error('The model file is damaged.');
    if (at > to) throw new Error('The model file is damaged.');
    yield { number: Math.floor(tag / 8), type, start, value, end: at };
  }
}

const sizeOf = (parts) => parts.reduce((n, p) => n + p.length, 0);
const wrap = (number, parts) => [writeNumber(number * 8 + BYTES), writeNumber(sizeOf(parts)), ...parts];
const entry = (key, value) => wrap(TENSOR_EXTERNAL_DATA, [...wrap(1, [text.encode(key)]), ...wrap(2, [text.encode(String(value))])]);

/** Copies a message, handing the fields numbered `number` to `change`. */
function rewrite(bytes, from, to, number, change) {
  const parts = [];
  for (const field of fields(bytes, from, to)) {
    if (field.number === number && field.type === BYTES) parts.push(...wrap(number, change(field)));
    else parts.push(bytes.subarray(field.start, field.end));
  }
  return parts;
}

/**
 * @param bytes a whole .onnx file
 * @param location the name the outline uses for the weights file
 * @returns the outline. Its positions refer to `bytes`, so pass `bytes` along as the weights file.
 */
export function splitWeights(bytes, location) {
  const parts = rewrite(bytes, 0, bytes.length, MODEL_GRAPH, (graph) =>
    rewrite(bytes, graph.value, graph.end, GRAPH_INITIALIZER, (tensor) => {
      const all = [...fields(bytes, tensor.value, tensor.end)];
      const raw = all.find((f) => f.number === TENSOR_RAW_DATA);
      if (!raw || raw.end - raw.value < KEEP_INLINE) return [bytes.subarray(tensor.value, tensor.end)];
      return [
        ...all.filter((f) => f !== raw).map((f) => bytes.subarray(f.start, f.end)),
        ...entry('location', location),
        ...entry('offset', raw.value),
        ...entry('length', raw.end - raw.value),
        writeNumber(TENSOR_DATA_LOCATION * 8),
        writeNumber(EXTERNAL),
      ];
    }),
  );
  const outline = new Uint8Array(sizeOf(parts));
  let at = 0;
  for (const part of parts) {
    outline.set(part, at);
    at += part.length;
  }
  return outline;
}
