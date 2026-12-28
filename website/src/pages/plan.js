// The study plan: a few settings in, a week-by-week schedule out.
import { add, fill, h } from '../lib/dom.js';
import { addDays, dayKey, formatDay } from '../lib/dates.js';
import { buildPlan } from '../lib/plan.js';
import { saveSetting, state } from '../lib/store.js';
import { plural } from '../lib/stats.js';
import { coachPanel } from '../ui/coach.js';
import { availableDomains, startCheckup, startPractice } from './start.js';

const DAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']];

export function planPage(main) {
  const out = h('div.plan-out');
  const coach = coachPanel('plan', { chat: true });
  const change = async (key, value) => {
    await saveSetting(key, value);
    await saveSetting('planReady', true);
    draw();
  };
  const { settings } = state;

  add(main,
    h('h1', 'Study plan'),
    h('form.plan-form', { onsubmit: (e) => e.preventDefault() },
      h('label', 'Test date', h('input', { type: 'date', min: addDays(dayKey(), 1), value: settings.testDate ?? '', onchange: (e) => change('testDate', e.target.value || null) })),
      h('label', 'Minutes a day', h('select', { onchange: (e) => change('minutes', Number(e.target.value)) },
        [15, 20, 30, 45, 60, 90].map((n) => h('option', { value: String(n), selected: n === settings.minutes }, String(n))))),
      h('fieldset', h('legend', 'Study days'), DAYS.map(([day, label]) => h('label.day', h('input', {
        type: 'checkbox', checked: settings.studyDays.includes(day),
        onchange: (e) => {
          const days = e.target.checked ? [...state.settings.studyDays, day] : state.settings.studyDays.filter((d) => d !== day);
          if (!days.length) e.target.checked = true; // a plan needs at least one day
          else change('studyDays', days);
        },
      }), label)))),
    out,
  );

  function draw() {
    const plan = buildPlan({ attempts: state.attempts, settings: state.settings, today: dayKey(), available: availableDomains() });
    coach.draw();
    const unknown = state.attempts.length < 14;
    fill(out,
      unknown && h('div.notice', h('p', 'This is mostly a guess until you’ve answered a few questions in each area. The quick check is 14 questions and takes about 20 minutes.'),
        h('button.primary', { onclick: startCheckup }, 'Take the quick check')),
      coach.el,
      h('h2', 'Next seven days'),
      h('ol.days', plan.week.map(({ day, tasks }, i) => h('li', { 'aria-current': i === 0 && 'date' },
        h('strong', i === 0 ? 'Today' : formatDay(day, { weekday: 'short', month: 'short', day: 'numeric' })),
        day === state.settings.testDate ? h('p', 'Test day')
          : tasks.length ? h('ul.plain', tasks.map((t) => h('li', h('span', t.kind === 'domain' ? t.domain : 'Mixed set'), h('span.quiet', plural(t.count, 'question')))))
            : h('p.quiet', 'Rest day')))),
      h('h2', 'Where your points are'),
      h('p', 'Areas are ranked by how often you miss them, times how much of the test they cover.'),
      h('ol.focus', plan.focus.map((d) => h('li',
        h('div', h('strong', d.name), h('p.quiet', d.percent == null ? 'Not enough answers yet' : `${d.percent}% right lately`), h('p', d.tip)),
        h('button', { 'aria-label': `Practice ${d.name}`, onclick: () => startPractice({ title: d.name, filter: { domain: d.name } }) }, 'Practice')))),
      h('p', `Keep these fresh with mixed sets: ${plan.upkeep.map((d) => d.name).join(', ')}.`),
      plan.missing.length > 0 && h('p', `${plan.missing.map((d) => d.name).join(' and ')} is on the test, but SAT Coach has no questions for it yet. Practice it with the College Board’s free Bluebook app.`),
      h('h2', 'Schedule'),
      plan.phases.length
        ? [h('p', `${plan.daysLeft} ${plan.daysLeft === 1 ? 'day' : 'days'} until ${formatDay(state.settings.testDate, { month: 'long', day: 'numeric' })}, about ${plan.hours} hours of study.`),
          h('ol.phases', plan.phases.map((p) => h('li', h('strong', p.when), h('p', p.what)))),
          h('p.quiet', 'Full practice tests are free in the College Board’s Bluebook app.')]
        : h('p', state.settings.testDate ? 'That test date has passed. Pick your next one above.' : 'Pick your test date above to get a week-by-week schedule.'),
    );
  }
  draw();
}
