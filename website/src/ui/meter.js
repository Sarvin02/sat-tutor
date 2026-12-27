import { h } from '../lib/dom.js';

/** A plain progress bar. */
export function meter(value, max, label) {
  return h('div.meter', { role: 'img', 'aria-label': label }, h('span', { style: `width:${Math.min(100, (100 * value) / max)}%` }));
}
