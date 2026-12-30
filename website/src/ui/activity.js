// The activity chart: one square for each day, going from bronze to bright gold with more answers.
import { h } from '../lib/dom.js';
import { addDays, dayKey, formatDay, parseDay } from '../lib/dates.js';
import { plural } from '../lib/stats.js';

const WEEKS = 39; // about nine months, which keeps the squares small and the chart short
const STEPS = [1, 5, 10, 20]; // answers needed for each shade
const shade = (n) => STEPS.filter((s) => n >= s).length;

export function activityChart(attempts, today) {
  const counts = new Map();
  for (const a of attempts) counts.set(dayKey(a.at), (counts.get(dayKey(a.at)) ?? 0) + 1);
  const monday = addDays(today, -((parseDay(today).getDay() + 6) % 7));
  const start = addDays(monday, -7 * (WEEKS - 1));

  const resting = 'Point at a square to see that day.';
  const readout = h('p.quiet.activity-readout', resting);
  const months = [];
  const cells = [];
  let studied = 0;
  let total = 0;
  for (let week = 0; week < WEEKS; week++) {
    const first = addDays(start, 7 * week);
    // A month is named above the first full week that starts in it.
    if (week === 0 ? parseDay(first).getDate() <= 14 : first.slice(0, 7) !== addDays(first, -7).slice(0, 7)) {
      months.push(h('span', { style: `grid-column:${week + 1}` }, formatDay(first, { month: 'short' })));
    }
    for (let i = 0; i < 7; i++) {
      const day = addDays(first, i);
      if (day > today) continue;
      const n = counts.get(day) ?? 0;
      if (n) studied++;
      total += n;
      cells.push(h('span.day-cell', {
        style: `grid-area:${i + 1}/${week + 1}`, 'data-shade': String(shade(n)), class: day === today ? 'today' : null,
        'data-label': `${formatDay(day, { weekday: 'short', month: 'short', day: 'numeric' })}: ${n ? plural(n, 'question') : 'no questions'}`,
      }));
    }
  }
  const grid = h('div.activity-grid', cells);
  grid.addEventListener('pointerover', (e) => { readout.textContent = e.target.dataset.label ?? resting; });
  grid.addEventListener('pointerleave', () => { readout.textContent = resting; });

  const scroller = h('div.activity-scroll', h('div.activity-months', { 'aria-hidden': 'true' }, months), grid);
  // On a narrow screen the chart scrolls; start at today's end.
  requestAnimationFrame(() => { scroller.scrollLeft = scroller.scrollWidth; });
  const recent = [...counts].filter(([day]) => day >= start).sort((a, b) => b[0].localeCompare(a[0]));
  return h('div.activity',
    h('div', { role: 'img', 'aria-label': `Activity for the last ${WEEKS} weeks: ${plural(total, 'question')} on ${plural(studied, 'day')}.` }, scroller),
    h('div.activity-foot', readout,
      h('span.activity-key', { 'aria-hidden': 'true' }, 'Less', [0, 1, 2, 3, 4].map((s) => h('span.day-cell', { 'data-shade': String(s) })), 'More')),
    recent.length > 0 && h('details', h('summary', 'Show as a list'), h('ul.plain', recent.map(([day, n]) => h('li', `${formatDay(day)}: ${plural(n, 'question')}`)))));
}
