// Answer-sheet bubbles, used wherever the app shows past answers.
import { h } from '../lib/dom.js';

/** result: true (right), false (missed) or null (not answered yet) */
export function bubble(result, text = '') {
  const kind = result == null ? 'open' : result ? 'right' : 'missed';
  return h(`span.bubble.${kind}`, { 'aria-hidden': 'true' }, text);
}

/** The last few answers as a row, oldest first, padded with empty bubbles. */
export function bubbleRow(attempts, length = 8) {
  const recent = attempts.slice(-length);
  const right = recent.filter((a) => a.correct).length;
  return h(
    'span.bubble-row',
    { role: 'img', 'aria-label': recent.length ? `${right} of the last ${recent.length} right` : 'Not tried yet' },
    Array.from({ length }, (_, i) => bubble(recent[i] ? recent[i].correct : null)),
  );
}
