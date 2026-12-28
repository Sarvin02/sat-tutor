// Missed questions: what is due today, what is coming, and why each was missed.
import { add, h } from '../lib/dom.js';
import { dayKey, formatDay } from '../lib/dates.js';
import { dueReviews } from '../lib/review.js';
import { dropReview, state } from '../lib/store.js';
import { inline } from '../lib/text.js';
import { plural } from '../lib/stats.js';
import { coachPanel } from '../ui/coach.js';
import { reasonPicker } from './session.js';
import { startReview } from './start.js';

const NONE = { difficulty: '', domain: '', skill: '', reason: '' };
let filters = { ...NONE }; // remembered until the page is reloaded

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

  const read = { difficulty: (e) => e.question.difficulty, domain: (e) => e.question.domain, skill: (e) => e.question.skill, reason: (e) => e.reason };
  const options = (key) => [...new Set(all.map(read[key]).filter(Boolean))].sort();
  // Clearing the last question of a kind would otherwise leave an empty list and no way to tell why.
  for (const key of Object.keys(filters)) if (filters[key] && !options(key).includes(filters[key])) filters[key] = '';
  const shown = all.filter((e) => Object.keys(filters).every((key) => !filters[key] || read[key](e) === filters[key]))
    .sort((a, b) => b.missedOn.localeCompare(a.missedOn));

  add(main,
    h('div.notice',
      h('p', due.length ? `${due.length} ${due.length === 1 ? 'question is' : 'questions are'} ready to retry today.` : `Nothing is due today. The next one comes back on ${formatDay(all[0].due)}.`),
      due.length > 0 && h('button.primary', { onclick: () => startReview(due.slice(0, 20)) }, `Review ${Math.min(due.length, 20)}`)),
  );
  const coach = coachPanel('misses');
  add(main, coach.el);
  const pick = (key, label) => h('label.select', label, h('select', { onchange: (e) => { filters[key] = e.target.value; dispatchEvent(new Event('sat:refresh')); } },
    h('option', { value: '' }, 'Any'), options(key).map((v) => h('option', { value: v, selected: filters[key] === v }, v[0].toUpperCase() + v.slice(1)))));
  const filtered = Object.values(filters).some(Boolean);
  add(main,
    h('div.toolbar', pick('difficulty', 'Difficulty'), pick('domain', 'Area'), pick('skill', 'Skill'), options('reason').length > 0 && pick('reason', 'Reason'),
      filtered && h('button.quiet-button', { onclick: () => { filters = { ...NONE }; dispatchEvent(new Event('sat:refresh')); } }, 'Clear filters')),
    h('p.quiet', { role: 'status' }, shown.length === all.length ? `${plural(all.length, 'missed question')}, newest first` : shown.length ? `${shown.length} of ${plural(all.length, 'missed question')}` : 'No missed questions match all of these filters.'));
  add(main, h('ul.misses', shown.map((entry) => {
    const { question: q } = entry;
    const last = state.attempts.findLast((a) => a.questionId === q.id && !a.correct);
    const row = h('li',
      h('div.miss-main',
        h('p.miss-head', h(`span.level.${q.difficulty}`, q.difficulty), h('span', q.skill), h('span.quiet', [formatDay(entry.missedOn), last?.ms && `${Math.round(last.ms / 1000)} seconds`].filter(Boolean).join(', '))),
        h('p.miss-text', inline(excerpt(q))),
        h('p.quiet', `Missed ${entry.misses === 1 ? 'once' : `${entry.misses} times`}, ${entry.due <= today ? 'due now' : `back on ${formatDay(entry.due)}`}.`),
        reasonPicker(q.id)),
      h('div.miss-actions',
        h('button', { onclick: () => startReview([entry]) }, 'Retry'),
        h('button.quiet-button', { onclick: async () => { await dropReview(q.id); dispatchEvent(new Event('sat:refresh')); } }, 'Remove')));
    return row;
  })));
}
