// The panel beside each page: level, streak, today's numbers and the test date.
import { h } from '../lib/dom.js';
import { addDays, dayKey, daysBetween, formatDay, parseDay } from '../lib/dates.js';
import { levelFor } from '../lib/levels.js';
import { answeredOn, averageTime, bestStreak, percentRight, streak } from '../lib/stats.js';
import { state } from '../lib/store.js';

let range = 'today';
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function meter(value, max, label) {
  return h('div.meter', { role: 'img', 'aria-label': label }, h('span', { style: `width:${Math.min(100, (100 * value) / max)}%` }));
}

function weekStrip(attempts, today) {
  const monday = addDays(today, -((parseDay(today).getDay() + 6) % 7));
  return h('ol.week', Array.from({ length: 7 }, (_, i) => {
    const day = addDays(monday, i);
    const studied = answeredOn(attempts, day).length > 0;
    const name = formatDay(day, { weekday: 'long' });
    return h('li', { class: [studied && 'studied', day === today && 'today'].filter(Boolean).join(' ') || null },
      h('span.week-mark', { 'aria-hidden': 'true' }), h('span', { 'aria-hidden': 'true' }, formatDay(day, { weekday: 'short' })),
      h('span.sr-only', `${name}: ${studied ? 'studied' : day > today ? 'not here yet' : 'not studied'}`));
  }));
}

function numbers(attempts, today) {
  const el = h('section', { 'aria-label': 'Your numbers' });
  const draw = () => {
    const own = range === 'today' ? answeredOn(attempts, today) : attempts;
    const tab = (value, label) => h('button.tab', { 'aria-pressed': String(range === value), onclick: () => { range = value; draw(); el.querySelector('[aria-pressed="true"]').focus(); } }, label);
    const stat = (value, label) => h('div', h('dd', value), h('dt', label));
    el.replaceChildren(
      h('div.tabs', tab('today', 'Today'), tab('all', 'All time')),
      h('dl.stats', stat(String(own.length), 'Questions'), stat(own.length ? `${percentRight(own)}%` : '–', 'Right'), stat(own.length ? `${averageTime(own)}s` : '–', 'Average time')));
  };
  draw();
  return el;
}

export function rail() {
  const { attempts, settings } = state;
  const today = dayKey();
  const { level, points, needed } = levelFor(attempts);
  const days = streak(attempts, today);
  const best = bestStreak(attempts);
  const studiedToday = answeredOn(attempts, today).length > 0;
  const left = settings.testDate ? daysBetween(today, settings.testDate) : null;

  return h('div.rail-body',
    h('section', { 'aria-label': 'Level' },
      h('div.rail-head', h('h2', `Level ${level}`), h('span.quiet', `${points} of ${needed} points`)),
      meter(points, needed, `${points} of ${needed} points to level ${level + 1}`)),
    h('section', { 'aria-label': 'Streak' },
      h('div.rail-head', h('h2', days ? `${days}-day streak` : 'No streak yet'), best > days && h('span.quiet', `Best: ${plural(best, 'day')}`)),
      weekStrip(attempts, today),
      h('p.quiet', studiedToday ? 'Today counts already.' : days ? 'Answer one question today to keep it.' : 'Answer one question to start one.')),
    numbers(attempts, today),
    h('section', { 'aria-label': 'Test date' },
      left > 0
        ? [h('h2', left === 1 ? 'Your test is tomorrow' : `${left} days until your test`), h('p.quiet', formatDay(settings.testDate, { weekday: 'long', month: 'long', day: 'numeric' }))]
        : left === 0 ? h('h2', 'Test day. Good luck!')
          : [h('h2', left === null ? 'When is your test?' : 'Your test date has passed'), h('a', { href: '#/plan' }, left === null ? 'Set your test date' : 'Pick the next one')]),
  );
}
