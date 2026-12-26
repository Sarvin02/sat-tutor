// Moves the page to a new version of the site. The service worker (public/sw.js) downloads an
// update in the background and takes over as soon as it is saved, but the page already on
// screen still runs the old code until it reloads.
import { h } from './dom.js';

export function watchForUpdates() {
  const workers = navigator.serviceWorker;
  let updating = Boolean(workers.controller); // false on a first visit, when there is nothing to replace
  let used = false;
  for (const event of ['pointerdown', 'keydown']) addEventListener(event, () => { used = true; }, { once: true, capture: true });
  workers.addEventListener('controllerchange', () => {
    if (!updating) {
      updating = true;
      return;
    }
    // Reload by ourselves only if the student hasn't started anything a reload could interrupt.
    if (!used) return location.reload();
    if (document.querySelector('.update')) return;
    document.body.append(
      h('div.update', { role: 'status' }, h('p', 'A new version of SAT Coach is ready.'),
        h('button.primary', { onclick: () => location.reload() }, 'Reload')));
  });
  workers.register('./sw.js').catch((error) => console.warn('Offline mode is off:', error));
}
