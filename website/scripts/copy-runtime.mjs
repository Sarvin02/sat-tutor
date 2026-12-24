// Copies ONNX Runtime (the engine that runs the model) out of node_modules so the site
// serves it itself. By default Transformers.js loads it from a CDN, which fails offline.
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = createRequire(import.meta.url);
// Resolve from inside Transformers.js, so we always get the version it was built for.
const fromTransformers = createRequire(here.resolve('@huggingface/transformers'));
const source = dirname(fromTransformers.resolve('onnxruntime-web'));
const target = fileURLToPath(new URL('../public/ort/', import.meta.url));

rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
for (const file of ['ort-wasm-simd-threaded.asyncify.mjs', 'ort-wasm-simd-threaded.asyncify.wasm']) {
  copyFileSync(join(source, file), join(target, file));
}
