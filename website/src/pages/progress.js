// Strengths and gaps, from the answers saved on this device.
import { add, h } from '../lib/dom.js';
import { addDays, dayKey, formatDay, parseDay } from '../lib/dates.js';
import { DOMAINS, MATH, RW } from '../lib/domains.js';
import { REASONS } from '../lib/review.js';
import { state } from '../lib/store.js';
import { accuracy, answeredOn, groupBy, streak } from '../lib/stats.js';
import { startCheckup } from './start.js';

export function progressPage(main) {
  const { attempts } = state;
  const today = dayKey();
  add(main, h('h1', 'Progress'));
  if (!attempts.length) {
    add(main, h('p', 'Answer a few questions and your strengths and gaps show up here. The quick check covers every area in 14 questions.'),
      h('button.primary', { onclick: startCheckup }, 'Take the quick check'));
    return;
  }

  const byDomain = groupBy(attempts, 'domain');
  const days = streak(attempts, today);
  add(main,
    h('p.lead', `You’ve answered ${attempts.length} ${attempts.length === 1 ? 'question' : 'questions'}${days > 1 ? ` and studied ${days} days in a row` : ''}.`),
    h('h2', 'Accuracy by area'),
    h('p.quiet', 'Based on your last 20 answers in each area.'),
    [MATH, RW].map((section) => h('table.bars',
      h('caption', section),
      h('tbody', DOMAINS.filter((d) => d.section === section).map((d) => {
        const own = byDomain.get(d.name) ?? [];
        const percent = accuracy(own);
        return h('tr', h('th', { scope: 'row' }, d.name),
          h('td.bar-cell', h('span.bar', { 'aria-hidden': 'true' }, percent != null && h('span.bar-fill', { style: `width:${percent}%` }))),
          h('td.bar-value', percent == null ? 'No answers' : own.length < 5 ? `${own.filter((a) => a.correct).length} of ${own.length}` : `${percent}%`));
      })))),
    h('h2', 'Last 5 weeks'),
    calendar(attempts, today),
  );

  const reasons = groupBy([...state.reviews.values()].filter((r) => r.reason), 'reason');
  if (reasons.size) {
    add(main, h('h2', 'Why you miss questions'),
      h('ul.plain', REASONS.filter((r) => reasons.has(r)).sort((a, b) => reasons.get(b).length - reasons.get(a).length).map((r) => h('li', `${r}: ${reasons.get(r).length}`))));
  }
  add(main, h('p.quiet', 'SAT Coach doesn’t predict a score. These questions haven’t been measured against real test-takers, so a number here would be a guess. The College Board’s free practice tests give you a real one.'));
}

function calendar(attempts, today) {
  const start = addDays(today, -28 - ((parseDay(today).getDay() + 6) % 7)); // back up to a Monday
  const cells = [];
  for (let day = start; day <= today; day = addDays(day, 1)) {
    const n = answeredOn(attempts, day).length;
    const level = n === 0 ? 0 : n < 10 ? 1 : n < 20 ? 2 : 3;
    const label = `${formatDay(day)}: ${n} ${n === 1 ? 'answer' : 'answers'}`;
    cells.push(h('li', { 'data-level': String(level), title: label }, h('span.sr-only', label)));
  }
  return h('div.calendar-wrap',
    h('div.calendar-days', { 'aria-hidden': 'true' }, ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d) => h('span', d))),
    h('ol.calendar', cells),
    h('p.quiet.calendar-key', 'Darker means more answers: under 10, 10 to 19, 20 or more.'));
}
