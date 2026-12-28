// The page's side of the model: starts the worker, sends it requests, and keeps one `tutor`
// object describing what the model is doing so any screen can show it.
import { saveSetting, state } from '../lib/store.js';
import { VERSION } from '../lib/version.js';
import { modelsFor } from './models.js';

/**
 * phase: 'checking' | 'unsupported' | 'none' | 'downloading' | 'paused' | 'saved' | 'loading' | 'ready'
 */
export const tutor = { phase: 'checking', models: [], model: null, progress: null, error: null, busy: false };

const listeners = new Set();
export function onTutorChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function set(changes) {
  Object.assign(tutor, changes);
  for (const fn of [...listeners]) fn(tutor);
}

let worker;
let nextId = 0;
const waiting = new Map();

function call(action, payload, onProgress) {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    waiting.set(id, { resolve, reject, onProgress });
    worker.postMessage({ id, action, payload });
  });
}

function startWorker() {
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    const entry = waiting.get(data.id);
    if (!entry) return;
    if (data.progress) return entry.onProgress?.(data.progress);
    waiting.delete(data.id);
    if (data.error) entry.reject(Object.assign(new Error(data.error.message), { name: data.error.name }));
    else entry.resolve(data.result);
  };
  worker.onerror = (event) => {
    event.preventDefault();
    for (const { reject } of waiting.values()) reject(new Error('The tutor stopped unexpectedly. Reload the page to restart it.'));
    waiting.clear();
  };
}

export async function initTutor() {
  startWorker();
  try {
    const { webgpu, halfPrecision } = await call('check', {
      baseUrl: new URL('./', document.baseURI).href,
      // For development: point at another server that lays files out like Hugging Face.
      modelHost: import.meta.env.VITE_MODEL_HOST,
    });
    const models = webgpu ? modelsFor({ halfPrecision }) : [];
    if (!models.length) return set({ phase: 'unsupported' });
    set({ models });
    await chooseModel(models.find((m) => m.id === state.settings.modelId) ?? models[0], false);
  } catch (error) {
    set({ phase: 'unsupported', error: error.message });
  }
}

export async function chooseModel(model, save = true) {
  if (tutor.busy || tutor.phase === 'downloading') return;
  if (save) {
    await call('unload');
    await saveSetting('modelId', model.id);
  }
  const saved = await call('saved', { model });
  set({ model, error: null, progress: null, phase: saved?.complete ? 'saved' : saved ? 'paused' : 'none' });
}

export async function downloadModel() {
  const { model } = tutor;
  const firstTry = tutor.phase === 'none';
  set({ phase: 'downloading', error: null, progress: null });
  try {
    // Ask the browser not to clear our storage when the disk gets full.
    await navigator.storage?.persist?.();
    const room = await navigator.storage?.estimate?.();
    if (firstTry && room && room.quota - room.usage < model.bytes) throw new DOMException('', 'QuotaExceededError');
    await call('download', { model }, (progress) => set({ progress }));
    set({ phase: 'saved', progress: null });
    await loadModel().catch(() => {}); // the failure is already on screen
  } catch (error) {
    const saved = await call('saved', { model }).catch(() => null);
    set({ phase: saved ? 'paused' : 'none', error: explainDownloadError(error) });
  }
}

function explainDownloadError(error) {
  if (error.name === 'AbortError') return null;
  if (error.name === 'QuotaExceededError') return 'There isn’t enough free disk space for the model. Free some up, then continue.';
  if (!navigator.onLine || error.name === 'TypeError' || /fetch/i.test(error.message)) {
    return 'The connection dropped. What you have so far is saved, so you can continue from there.';
  }
  return error.message;
}

export const pauseDownload = () => call('stopDownload');

export async function removeModel() {
  await call('remove', { model: tutor.model });
  set({ phase: 'none', progress: null, error: null });
}

export async function loadModel() {
  if (tutor.phase === 'ready') return;
  set({ phase: 'loading', error: null });
  try {
    await call('load', { model: tutor.model });
    set({ phase: 'ready' });
  } catch (error) {
    set({ phase: 'saved', error: `The tutor couldn’t start. Close other heavy tabs and try again, or switch to a lighter model in Settings. (${error.message}, version ${VERSION})` });
    throw error;
  }
}

/**
 * Streams a reply. `onText` gets each new bit of text as the model writes it. `system` and `limit`
 * replace the tutor's own instructions and longest reply; the coach uses them.
 */
export async function askTutor(messages, onText, { system, limit } = {}) {
  if (tutor.busy) throw new Error('The tutor is still answering.');
  set({ busy: true });
  try {
    await loadModel();
    return await call('reply', { messages: messages.map(({ role, content }) => ({ role, content })), system, limit }, ({ text }) => onText(text));
  } finally {
    set({ busy: false });
  }
}
export const stopReply = () => call('stopReply');
