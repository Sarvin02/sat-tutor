// Test scores the student types in: a chart, a list, and a form to add one.
import { fill, h } from '../lib/dom.js';
import { dayKey, formatDay } from '../lib/dates.js';
import { byDate, isScore, KINDS } from '../lib/scores.js';
import { saveSetting, state } from '../lib/store.js';
import { scoreChart } from './score-chart.js';

export function scores() {
  const el = h('div.scores');
  let series = 'total';
  let adding = false;
  const draw = () => {
    const list = byDate(state.settings.scores);
    const last = list.at(-1);
    const save = async (next) => {
      await saveSetting('scores', next);
      adding = false;
      draw();
    };
    const tab = (key, label, value) => h('button.score-tab', { 'aria-pressed': String(series === key), onclick: () => { series = key; draw(); } }, h('span', label), h('strong', value));
    fill(el,
      last && [
        h('div.score-tabs', tab('total', 'Total', last.math + last.rw), tab('math', 'Math', last.math), tab('rw', 'Reading and Writing', last.rw)),
        scoreChart(list, series),
        h('ul.score-list', [...list].reverse().map((s) => h('li',
          h('strong', String(s.math + s.rw)), h('span', `${s.kind}, ${formatDay(s.date, { month: 'short', day: 'numeric', year: 'numeric' })}`), h('span.quiet', `Math ${s.math}, Reading and Writing ${s.rw}`),
          h('button.quiet-button', { 'aria-label': `Remove the score from ${formatDay(s.date)}`, onclick: () => save(state.settings.scores.filter((x) => x.id !== s.id)) }, 'Remove')))),
      ],
      !last && h('p', 'Add scores from the real SAT or a full practice test, such as the free ones in the College Board’s Bluebook app, to see how they change.'),
      adding ? form(save, () => { adding = false; draw(); }) : h('button', { onclick: () => { adding = true; draw(); el.querySelector('select').focus(); } }, 'Add a score'),
      h('p.quiet', 'SAT Coach doesn’t estimate a score. These questions haven’t been measured against real test-takers, so a number here would be a guess.'));
  };
  draw();
  return el;
}

function form(save, cancel) {
  const kind = h('select', KINDS.map((k) => h('option', { value: k }, k)));
  const date = h('input', { type: 'date', max: dayKey(), value: dayKey(), required: true });
  const section = () => h('input', { type: 'number', min: '200', max: '800', step: '10', required: true });
  const rw = section();
  const math = section();
  return h('form.score-form', {
    onsubmit: (e) => {
      e.preventDefault();
      const score = { id: crypto.randomUUID(), kind: kind.value, date: date.value, math: Number(math.value), rw: Number(rw.value) };
      if (isScore(score)) save([...state.settings.scores, score]);
    },
  }, h('label', 'Test', kind), h('label', 'Date', date), h('label', 'Reading and Writing', rw), h('label', 'Math', math),
  h('div.actions', h('button.primary', { type: 'submit' }, 'Save score'), h('button', { type: 'button', onclick: cancel }, 'Cancel')));
}
