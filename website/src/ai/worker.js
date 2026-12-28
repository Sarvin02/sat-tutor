// Runs the model. This is a "web worker": a second thread, so the page stays smooth while the
// model thinks. The page talks to it by messages (see tutor.js for the other end).
import {
  AutoModelForCausalLM,
  AutoTokenizer,
  InterruptableStoppingCriteria,
  ModelRegistry,
  TextStreamer,
  env,
} from '@huggingface/transformers';
import { SYSTEM_PROMPT } from '../generated/system-prompt.js';
import * as store from './model-store.js';
import { splitWeights } from './split-weights.js';

// The recipe for laying out a chat as text. Older models keep it inside tokenizer_config.json,
// newer exports in this separate file, which Transformers.js doesn't fetch by itself.
const TEMPLATE_FILE = 'chat_template.jinja';
const MAX_PROMPT_TOKENS = 3000; // older messages are dropped past this, to save memory
const MAX_REPLY_TOKENS = 1024;

let siteUrl;
let model;
let tokenizer;
let loading; // shared by callers, so two questions in a row don't load the model twice
let downloadStop;
const outlines = new Map(); // small versions of the model files, used in place of the big ones
const stopper = new InterruptableStoppingCriteria();

const fileUrl = (id, file) => env.remoteHost + env.remotePathTemplate.replace('{model}', id).replace('{revision}', 'main') + file;
// While the model loads, everything must come from what is saved. A few optional files don't
// exist for every model, and "not found" is the answer the library expects for those.
const savedFilesOnly = async () => new Response(null, { status: 404 });
const openSaved = async (url) => (outlines.has(url) ? new Response(outlines.get(url)) : store.openFile(url));

/** Splits each saved model file (see split-weights.js) and returns the weights to hand the engine. */
async function prepareWeights(choice) {
  const { files } = await store.readRecord(choice);
  const weights = [];
  for (const url of files) {
    // Models exported in two files are already split.
    if (!url.endsWith('.onnx') || files.some((f) => f.startsWith(`${url}_data`))) continue;
    const data = await store.readFile(url);
    const path = `${url.split('/').pop()}.weights`;
    outlines.set(url, splitWeights(data, path));
    weights.push({ path, data });
  }
  return weights;
}
const engineUrls = () => ({
  mjs: new URL('ort/ort-wasm-simd-threaded.asyncify.mjs', siteUrl).href,
  wasm: new URL('ort/ort-wasm-simd-threaded.asyncify.wasm', siteUrl).href,
});

const actions = {
  /** Finds out what this computer can do. */
  async check({ baseUrl, modelHost }) {
    siteUrl = baseUrl;
    if (modelHost) env.remoteHost = modelHost;
    env.allowLocalModels = false;
    env.useWasmCache = false; // the service worker saves the engine
    env.useCustomCache = true;
    env.customCache = { match: openSaved, put: async () => {} }; // download() does the saving
    env.backends.onnx.wasm.wasmPaths = engineUrls();
    const adapter = await self.navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
    return { webgpu: Boolean(adapter), halfPrecision: Boolean(adapter?.features.has('shader-f16')) };
  },

  async saved({ model }) {
    const record = await store.readRecord(model);
    return record && { bytes: record.bytes, complete: record.complete };
  },

  async download({ model }, report) {
    downloadStop = new AbortController();
    const { signal } = downloadStop;
    // Only one tab may download at a time, or both would fetch the same gigabyte.
    return navigator.locks.request('sat-coach-download', { ifAvailable: true }, async (lock) => {
      if (!lock) throw new Error('Another SAT Coach tab is already downloading. Wait for it to finish, then reload this page.');
      const list = await ModelRegistry.get_files(model.id, { dtype: model.dtype, device: 'webgpu', include_processor: false });
      const files = [...new Set(list)].map((f) => fileUrl(model.id, f));
      const template = fileUrl(model.id, TEMPLATE_FILE);
      if ((await fetch(template, { headers: { Range: 'bytes=0-0' }, signal })).ok) files.push(template);
      await store.writeRecord(model, { files, bytes: 0, complete: false });
      // Small files first, so the one big file drives the progress bar.
      files.sort((a, b) => /\.onnx/.test(a) - /\.onnx/.test(b));
      let finished = 0;
      let last = 0;
      for (const url of files) {
        finished += await store.downloadFile(url, {
          signal,
          onProgress: (loaded, total) => {
            if (Date.now() - last < 200) return;
            last = Date.now();
            report({ loaded: finished + loaded, total: Math.max(model.bytes, finished + total) });
          },
        });
      }
      await Promise.all(Object.values(engineUrls()).map(async (url) => {
        const response = await fetch(url);
        if (!response.ok) throw new Error('The engine that runs the model did not download.');
        await response.arrayBuffer();
      }));
      await store.writeRecord(model, { files, bytes: finished, complete: true });
      return { bytes: finished };
    });
  },

  async stopDownload() {
    downloadStop?.abort(new DOMException('Download paused.', 'AbortError'));
  },

  load({ model: choice }) {
    loading ??= (async () => {
      const online = env.fetch;
      env.fetch = savedFilesOnly;
      try {
        tokenizer = await AutoTokenizer.from_pretrained(choice.id);
        tokenizer.chat_template ??= await (await store.openFile(fileUrl(choice.id, TEMPLATE_FILE)))?.text();
        const externalData = await prepareWeights(choice);
        model = await AutoModelForCausalLM.from_pretrained(choice.id, {
          dtype: choice.dtype,
          device: 'webgpu',
          ...(externalData.length && { session_options: { externalData } }),
        });
      } catch (error) {
        loading = null;
        throw error;
      } finally {
        env.fetch = online;
        outlines.clear();
      }
    })();
    return loading;
  },

  async unload() {
    await model?.dispose();
    model = tokenizer = loading = null;
  },

  async remove({ model: choice }) {
    await actions.unload();
    await store.deleteModel(choice);
  },

  async reply({ messages, system = SYSTEM_PROMPT, limit = MAX_REPLY_TOKENS }, report) {
    stopper.reset();
    const inputs = fitPrompt(messages, system);
    const streamer = new TextStreamer(tokenizer, {
      skip_prompt: true,
      skip_special_tokens: true,
      callback_function: (text) => report({ text }),
    });
    const output = await model.generate({
      ...inputs,
      max_new_tokens: limit,
      do_sample: false, // always the likeliest next word: same as our evaluation, and best for math
      streamer,
      stopping_criteria: stopper,
    });
    const tokens = output.dims.at(-1) - inputs.input_ids.dims.at(-1);
    return { cutOff: !stopper.interrupted && tokens >= limit, stopped: stopper.interrupted };
  },

  async stopReply() {
    stopper.interrupt();
  },
};

/** Turns the chat into tokens, dropping the oldest follow-ups if it has grown too long. */
function fitPrompt(messages, system) {
  const encode = (list) =>
    tokenizer.apply_chat_template([{ role: 'system', content: system }, ...list], {
      add_generation_prompt: true,
      enable_thinking: false, // the model is trained and tested with thinking off
      return_dict: true,
    });
  // The first exchange is kept because it holds the question the chat is about.
  const start = messages.slice(0, 2);
  let rest = messages.slice(2);
  let inputs = encode([...start, ...rest]);
  while (inputs.input_ids.dims.at(-1) > MAX_PROMPT_TOKENS && rest.length > 1) {
    rest = rest.slice(2);
    inputs = encode([...start, ...rest]);
  }
  return inputs;
}

self.onmessage = async ({ data: { id, action, payload } }) => {
  try {
    const result = await actions[action](payload ?? {}, (progress) => self.postMessage({ id, progress }));
    self.postMessage({ id, result });
  } catch (error) {
    self.postMessage({ id, error: { name: error?.name ?? 'Error', message: error?.message ?? String(error) } });
  }
};
