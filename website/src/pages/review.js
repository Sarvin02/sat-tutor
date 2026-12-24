// Missed questions: what is due today, what is coming, and why each was missed.
import { add, h } from '../lib/dom.js';
import { dayKey, formatDay } from '../lib/dates.js';
import { dueReviews, REASONS } from '../lib/review.js';
import { dropReview, state } from '../lib/store.js';
import { inline } from '../lib/text.js';
import { reasonPicker } from './session.js';
import { startReview } from './start.js';

let filter = '';

const excerpt = (q) => {
  const text = (q.stem.startsWith('Which choice') && q.passage ? q.passage : q.stem).split('\n\n').find((p) => !p.startsWith('$$')) ?? q.stem;
  return text;
};

export function reviewPage(main) {
  const today = dayKey();
  const all = [...state.reviews.values()].sort((a, b) => a.due.localeCompare(b.due));
  const due = dueReviews(all, today);
  add(main, h('h1', 'Review'));
  if (!all.length) {
    add(main, h('p', 'Questions you miss are saved here. They come back after 1 day, then 3, 7 and 14, until you’ve got them right every time.'),
      h('a.button.primary', { href: '#/practice' }, 'Start practicing'));
    return;
  }

  const counts = REASONS.map((r) => [r, all.filter((e) => e.reason === r).length]).filter(([, n]) => n);
  if (filter && !counts.some(([r]) => r === filter)) filter = '';
  const shown = filter ? all.filter((e) => e.reason === filter) : all;

  add(main,
    h('div.notice',
      h('p', due.length ? `${due.length} ${due.length === 1 ? 'question is' : 'questions are'} ready to retry today.` : `Nothing is due today. The next one comes back on ${formatDay(all[0].due)}.`),
      due.length > 0 && h('button.primary', { onclick: () => startReview(due.slice(0, 20)) }, `Review ${Math.min(due.length, 20)}`)),
  );
  if (counts.length) {
    const chip = (value, label) => h('button.chip', { 'aria-pressed': String(filter === value), onclick: () => { filter = value; dispatchEvent(new Event('sat:refresh')); } }, label);
    add(main, h('div.reasons', { role: 'group', 'aria-label': 'Filter by reason' }, chip('', `All ${all.length}`), counts.map(([r, n]) => chip(r, `${r} ${n}`))));
  }
  add(main, h('ul.misses', shown.map((entry) => {
    const { question: q } = entry;
    const row = h('li',
      h('div.miss-main',
        h('p.miss-text', inline(excerpt(q))),
        h('p.quiet', `${q.skill}. Missed ${entry.misses === 1 ? 'once' : `${entry.misses} times`}, ${entry.due <= today ? 'due now' : `back on ${formatDay(entry.due)}`}.`),
        reasonPicker(q.id)),
      h('div.miss-actions',
        h('button', { onclick: () => startReview([entry]) }, 'Retry'),
        h('button.quiet-button', { onclick: async () => { await dropReview(q.id); dispatchEvent(new Event('sat:refresh')); } }, 'Remove')));
    return row;
  })));
}
