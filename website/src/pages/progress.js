// Strengths and gaps, from the answers saved on this device.
import { add, fill, h } from '../lib/dom.js';
import { dayKey, formatDay } from '../lib/dates.js';
import { DOMAINS, MATH, RW } from '../lib/domains.js';
import { REASONS } from '../lib/review.js';
import { byDate, isScore, KINDS } from '../lib/scores.js';
import { saveSetting, state } from '../lib/store.js';
import { averageTime, groupBy, mastery } from '../lib/stats.js';
import { activityChart } from '../ui/activity.js';
import { plural } from '../ui/rail.js';
import { scoreChart } from '../ui/score-chart.js';
import { availableDomains, startCheckup, startPractice } from './start.js';

const SEGMENTS = 10;
const SKILL_WINDOW = 10;

export function progressPage(main) {
  const { attempts } = state;
  add(main,
    h('h1', 'Progress'),
    !attempts.length && h('div.notice', h('p', 'Answer a few questions and this page fills in. The quick check covers every area we have in 14 questions.'),
      h('button.primary', { onclick: startCheckup }, 'Take the quick check')),
    h('h2', 'Activity'), activityChart(attempts, dayKey()),
    h('h2', 'Mastery'),
    h('p.quiet', 'How many of your last 20 questions in each area you got right. It fills up as you practice.'),
    h('div.mastery', [RW, MATH].map(section)),
    h('h2', 'Test scores'), scores(),
  );
  const reasons = groupBy([...state.reviews.values()].filter((r) => r.reason), 'reason');
  if (reasons.size) {
    add(main, h('h2', 'Why you miss questions'),
      h('ul.plain', REASONS.filter((r) => reasons.has(r)).sort((a, b) => reasons.get(b).length - reasons.get(a).length).map((r) => h('li', `${r}: ${reasons.get(r).length}`))));
  }
}

function segments({ right, size }) {
  const filled = Math.round((right / size) * SEGMENTS);
  return h('span.segments', { 'aria-hidden': 'true' }, Array.from({ length: SEGMENTS }, (_, i) => h('span', { class: i < filled ? 'on' : null })));
}

function section(name) {
  const byDomain = groupBy(state.attempts, 'domain');
  const available = availableDomains();
  return h('section', h('h3', name), DOMAINS.filter((d) => d.section === name).map((d) => {
    if (!available.has(d.name)) return h('div.area.empty', h('h4', d.name), h('p.quiet', 'No questions here yet.'));
    const own = byDomain.get(d.name) ?? [];
    const score = mastery(own);
    const skills = [...new Set(state.bank.filter((q) => q.domain === d.name).map((q) => q.skill))].sort();
    const bySkill = groupBy(own, 'skill');
    return h('div.area',
      h('div.area-head', h('h4', d.name), h('strong.area-percent', `${score.percent}%`, h('span.sr-only', ' mastery'))),
      segments(score),
      h('div.area-foot',
        h('p.quiet', own.length ? `${plural(own.length, 'question')}, ${averageTime(own)}s each` : 'Not started'),
        h('button.quiet-button', { 'aria-label': `Practice ${d.name}`, onclick: () => startPractice({ title: d.name, filter: { domain: d.name } }) }, 'Practice')),
      h('details', h('summary', plural(skills.length, 'skill')), h('ul.area-skills', skills.map((skill) => {
        const s = mastery(bySkill.get(skill) ?? [], SKILL_WINDOW);
        return h('li', h('span', skill), segments(s), h('span.quiet', `${s.right} of last ${s.size}`));
      }))));
  }));
}

function scores() {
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
