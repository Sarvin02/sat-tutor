// The modules students can arrange on the Today and Progress pages. Each has a name, used while
// arranging, and `draw`, which returns its contents, or null when there is nothing to show yet.
import { h } from '../lib/dom.js';
import { addDays, dayKey, daysBetween, formatDay, parseDay } from '../lib/dates.js';
import { levelFor } from '../lib/levels.js';
import { buildPlan, taskProgress } from '../lib/plan.js';
import { dueReviews, REASONS } from '../lib/review.js';
import { answeredOn, averageTime, bestStreak, groupBy, mastery, percentRight, plural, streak } from '../lib/stats.js';
import { state } from '../lib/store.js';
import { availableDomains, startCheckup, startPractice, startReview } from '../pages/start.js';
import { coachBrief } from './coach.js';
import { activityChart } from './activity.js';
import { icon } from './icons.js';
import { masteryBars } from './mastery.js';
import { meter } from './meter.js';
import { core, FULL_CHARGE } from './core.js';
import { scores } from './scores.js';

const CHECKUP = 14;

/** What today holds, shared by the modules that show it. */
function todaysWork() {
  const { attempts, settings } = state;
  const today = dayKey();
  const due = dueReviews([...state.reviews.values()], today);
  const plan = buildPlan({ attempts, settings, today, available: availableDomains() });
  const tasks = taskProgress(plan.today, answeredOn(attempts, today));
  // Until the quick check is done there is too little to plan from.
  const isNew = attempts.length < CHECKUP && !settings.session && !due.length;
  return { attempts, today, due, plan, tasks, isNew, session: settings.session };
}

const titleOf = (t) => (t.kind === 'domain' ? t.domain : 'Mixed set');
const startTask = (t) => startPractice({ title: titleOf(t), filter: t.kind === 'domain' ? { domain: t.domain } : {}, count: t.count - t.done });
const retry = (due) => startReview(due.slice(0, 20));

function coreModule() {
  const { attempts, today, due, tasks, isNew, session } = todaysWork();
  if (isNew) {
    return h('div.hero.first',
      h('div.hero-text',
        h('h2', attempts.length ? 'Pick up where you left off' : 'A free SAT tutor that lives on your computer'),
        h('p.lead', 'See exactly why an answer was wrong, and get a plan for what to practice. No account, and it works offline.'),
        h('div.actions', h('button.primary', { onclick: startCheckup }, 'Take the quick check'), h('a.button', { href: '#/practice' }, 'Choose a skill instead')),
        h('p.quiet', '14 questions, about 20 minutes, two from each area.')),
      core());
  }
  const left = tasks.reduce((n, t) => n + t.count - t.done, 0) + due.length;
  const days = streak(attempts, today);
  const next = tasks.find((t) => t.done < t.count);
  const charge = Math.min(days, FULL_CHARGE);
  return h('div.hero',
    h('div.hero-text',
      h('h2', left ? `${plural(left, 'question')} to go today` : tasks.length ? 'Done for today' : 'Rest day'),
      h('p.lead', charge === FULL_CHARGE
        ? `${days} days in a row. Your core is fully charged.`
        : days ? `${plural(days, 'day')} in a row. ${plural(FULL_CHARGE - charge, 'more day')} and your core is fully charged.`
          : 'Study today to light the first cell of your core. Each day in a row lights one more.'),
      session && h('p', `In progress: ${session.title}, question ${Math.min(session.index + 1, session.questions.length)} of ${session.questions.length}.`),
      h('div.actions',
        session ? h('a.button.primary', { href: '#/session' }, 'Continue your set')
          : due.length ? h('button.primary', { onclick: () => retry(due) }, `Retry ${plural(Math.min(due.length, 20), 'missed question')}`)
            : next ? h('button.primary', { onclick: () => startTask(next) }, next.done ? 'Continue' : 'Start')
              : h('a.button.primary', { href: '#/practice' }, 'Practice anyway'))),
    core(charge));
}

function planModule() {
  const { due, tasks, isNew } = todaysWork();
  if (isNew) return null;
  const row = (title, done, count, start, verb) => {
    const complete = done >= count;
    return h('li', { class: complete ? 'complete' : null },
      h('div', h('h3', title), h('p.quiet', complete ? `${count} done` : done ? `${done} of ${count} done` : plural(count, 'question'))),
      meter(done, count, `${done} of ${count} done`),
      !complete && h('button.primary', { onclick: start, 'aria-label': `${verb}: ${title}` }, verb));
  };
  const rows = [
    due.length > 0 && row('Retry missed questions', 0, due.length, () => retry(due), 'Review'),
    ...tasks.map((t) => row(titleOf(t), t.done, t.count, () => startTask(t), t.done ? 'Continue' : 'Start')),
  ].filter(Boolean);
  return [h('h2', 'Today’s plan'),
    rows.length ? h('ul.tasks', rows) : h('p', 'Nothing is planned for today, but you can still practice.'),
    h('p', state.settings.planReady ? h('a', { href: '#/plan' }, 'Change your plan')
      : ['This assumes 30 minutes a day on weekdays. ', h('a', { href: '#/plan' }, 'Set your test date and schedule')])];
}

function focusModule() {
  const { attempts, plan } = todaysWork();
  if (!attempts.length) return null;
  return [h('h2', 'Where to focus'), h('ul.focus-tiles', plan.focus.map((d) => {
    const score = mastery(attempts.filter((a) => a.domain === d.name));
    return h('li', { title: d.tip }, h('strong', d.name), h('button.quiet-button', { 'aria-label': `Practice ${d.name}`, onclick: () => startPractice({ title: d.name, filter: { domain: d.name } }) }, 'Practice'),
      meter(score.right, score.size, `${score.percent}% mastery`), h('span.quiet', `${score.percent}%`));
  }))];
}

function howtoModule() {
  if (!todaysWork().isNew) return null;
  return [h('h2', 'How it works'), h('ul.features', [
    ['practice', 'Practice', `${state.bank.length.toLocaleString()} questions, each with a worked solution checked by code.`],
    ['review', 'Review', 'Questions you miss come back after 1, 3, 7 and 14 days, until they stick.'],
    ['progress', 'Progress', 'See your activity, your mastery of each skill, and your own test scores.'],
    ['tutor', 'Tutor', 'Ask an AI tutor that runs on your own computer, even with no internet.'],
  ].map(([page, name, text]) => h('li', h('a', { href: `#/${page}` }, icon(page), h('strong', name)), h('p', text))))];
}

function streakModule() {
  const { attempts } = state;
  const today = dayKey();
  const days = streak(attempts, today);
  const best = bestStreak(attempts);
  const monday = addDays(today, -((parseDay(today).getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(monday, i);
    const studied = answeredOn(attempts, day).length > 0;
    return h('li', { class: day === today ? 'today' : null },
      core(studied ? FULL_CHARGE : 0, false), h('span', { 'aria-hidden': 'true' }, formatDay(day, { weekday: 'short' })),
      h('span.sr-only', `${formatDay(day, { weekday: 'long' })}: ${studied ? 'studied' : day > today ? 'not here yet' : 'not studied'}`));
  });
  return [
    h('div.module-head', h('h2', days ? `${days}-day streak` : 'No streak yet'),
      h('span.quiet', answeredOn(attempts, today).length ? 'Today counts already.' : days ? 'Answer one question today to keep it.' : 'Answer one question to start one.', best > days && ` Best: ${plural(best, 'day')}.`)),
    h('ol.week', week)];
}

function levelModule() {
  const { level, points, needed } = levelFor(state.attempts);
  return [h('div.module-head', h('h2', `Level ${level}`), h('span.quiet', `${points} of ${needed} points`)),
    meter(points, needed, `${points} of ${needed} points to level ${level + 1}`),
    h('p.quiet', 'Harder questions earn more points.')];
}

let range = 'today';
function numbersModule() {
  const el = h('div.numbers');
  const draw = () => {
    const own = range === 'today' ? answeredOn(state.attempts, dayKey()) : state.attempts;
    const tab = (value, label) => h('button.tab', { 'aria-pressed': String(range === value), onclick: () => { range = value; draw(); el.querySelector('[aria-pressed="true"]').focus(); } }, label);
    const stat = (value, label) => h('div', h('dd', value), h('dt', label));
    el.replaceChildren(
      h('div.module-head', h('h2', 'Your numbers'), h('div.tabs', tab('today', 'Today'), tab('all', 'All time'))),
      h('dl.stats', stat(String(own.length), 'Questions'), stat(own.length ? `${percentRight(own)}%` : '–', 'Right'), stat(own.length ? `${averageTime(own)}s` : '–', 'Average time')));
  };
  draw();
  return el;
}

function testModule() {
  const { testDate } = state.settings;
  const left = testDate ? daysBetween(dayKey(), testDate) : null;
  if (left > 0) return [h('h2', left === 1 ? 'Your test is tomorrow' : `${left} days until your test`), h('p.quiet', formatDay(testDate, { weekday: 'long', month: 'long', day: 'numeric' }))];
  if (left === 0) return h('h2', 'Test day. Good luck!');
  return [h('h2', left === null ? 'When is your test?' : 'Your test date has passed'), h('p', h('a', { href: '#/plan' }, left === null ? 'Set your test date' : 'Pick the next one'))];
}

function reasonsModule() {
  const reasons = groupBy([...state.reviews.values()].filter((r) => r.reason), 'reason');
  if (!reasons.size) return null;
  return [h('h2', 'Why you miss questions'),
    h('ul.reason-list', REASONS.filter((r) => reasons.has(r)).sort((a, b) => reasons.get(b).length - reasons.get(a).length)
      .map((r) => h('li', h('span', r), h('strong', String(reasons.get(r).length)))))];
}

export const MODULES = {
  rose: { name: 'Power core', draw: coreModule, bare: true },
  coach: { name: 'Your coach', draw: () => (todaysWork().isNew ? null : coachBrief()) },
  streak: { name: 'Streak', draw: streakModule },
  plan: { name: 'Today’s plan', draw: planModule },
  focus: { name: 'Where to focus', draw: focusModule },
  test: { name: 'Test date', draw: testModule },
  level: { name: 'Level', draw: levelModule },
  numbers: { name: 'Your numbers', draw: numbersModule },
  activity: { name: 'Activity', draw: () => [h('h2', 'Activity'), activityChart(state.attempts, dayKey())] },
  mastery: { name: 'Mastery', draw: () => [h('h2', 'Mastery'), h('p.quiet', 'How many of your last 20 questions in each area you got right. It fills up as you practice.'), masteryBars()] },
  scores: { name: 'Test scores', draw: () => [h('h2', 'Test scores'), scores()] },
  reasons: { name: 'Why you miss questions', draw: reasonsModule },
  howto: { name: 'How it works', draw: howtoModule },
};
