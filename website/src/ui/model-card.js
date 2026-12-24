// The download / start / error panel for the model, shown in the tutor and in Settings.
import { downloadModel, loadModel, onTutorChange, pauseDownload, tutor } from '../ai/tutor.js';
import { h } from '../lib/dom.js';

export const size = (bytes) => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${Math.round(bytes / 1e6)} MB`);

export function phaseLabel({ phase, progress }) {
  if (phase === 'downloading') return progress ? `Downloading tutor, ${percent(progress)}%` : 'Downloading tutor';
  return {
    checking: 'Checking this computer',
    unsupported: 'Tutor can’t run here',
    none: 'Tutor not downloaded',
    paused: 'Download paused',
    saved: 'Tutor saved for offline',
    loading: 'Starting tutor',
    ready: 'Tutor ready',
  }[phase];
}
const percent = ({ loaded, total }) => Math.min(99, Math.floor((100 * loaded) / total));

function contents() {
  const { phase, model, progress, error } = tutor;
  const problem = error && h('p.problem', { role: 'alert' }, error);
  if (phase === 'checking') return [h('p', 'Checking whether the tutor can run on this computer…')];
  if (phase === 'unsupported') {
    return [
      h('h3', 'The tutor can’t run in this browser'),
      h('p', 'It needs WebGPU, the browser feature that lets a page use the graphics chip. Try the latest Chrome or Edge on a laptop or desktop.'),
      h('p', 'Practice, worked solutions, review and your plan all work without it.'),
      problem,
    ];
  }
  if (phase === 'none') {
    return [
      h('h3', 'Download the tutor'),
      h('p', `It’s one ${size(model.bytes)} download. After that it runs on this computer with no internet, and your questions never leave it.`),
      problem,
      h('button.primary', { onclick: downloadModel }, `Download (${size(model.bytes)})`),
    ];
  }
  if (phase === 'downloading') {
    return [
      h('h3', 'Downloading the tutor'),
      h('progress', { max: 100, value: progress ? percent(progress) : 0, 'aria-label': 'Download progress' }),
      h('p', progress ? `${size(progress.loaded)} of ${size(progress.total)}. You can keep practicing while it downloads, but leave this tab open.` : 'Connecting…'),
      h('button', { onclick: pauseDownload }, 'Pause'),
    ];
  }
  if (phase === 'paused') {
    return [
      h('h3', 'Download paused'),
      h('p', 'What you have so far is saved on this computer.'),
      problem,
      h('button.primary', { onclick: downloadModel }, 'Continue download'),
    ];
  }
  if (phase === 'loading') return [h('h3', 'Starting the tutor'), h('p', 'Loading the model into graphics memory. This can take a minute the first time.')];
  if (phase === 'saved') {
    return [
      h('h3', 'The tutor is saved on this computer'),
      problem,
      h('button.primary', { onclick: () => loadModel().catch(() => {}) }, error ? 'Try again' : 'Start tutor'),
    ];
  }
  return [h('h3', 'The tutor is ready'), h('p', 'It works with or without internet.')];
}

/** Keeps itself up to date. Returns { el, stop }. */
export function modelCard() {
  const el = h('section.model-card', { 'aria-label': 'Tutor model' });
  let shown;
  const draw = () => {
    // While downloading, only the numbers change, so update in place and keep keyboard focus.
    if (shown === 'downloading' && tutor.phase === 'downloading' && tutor.progress && el.querySelector('progress')) {
      const [, bar, text] = contents();
      el.querySelector('progress').value = bar.value;
      el.querySelector('p').textContent = text.textContent;
      return;
    }
    shown = tutor.phase;
    el.replaceChildren(...contents().filter(Boolean));
  };
  draw();
  return { el, stop: onTutorChange(draw) };
}
