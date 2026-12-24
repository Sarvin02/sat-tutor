// The home page: what to do today.
import { bubble } from '../ui/bubbles.js';
import { add, h } from '../lib/dom.js';
import { dayKey, formatDay } from '../lib/dates.js';
import { buildPlan, taskProgress } from '../lib/plan.js';
import { dueReviews } from '../lib/review.js';
import { state } from '../lib/store.js';
import { answeredOn, streak } from '../lib/stats.js';
import { availableDomains, startCheckup, startPractice, startReview } from './start.js';

const CHECKUP = 14;

export function todayPage(main) {
  const { attempts, settings } = state;
  const today = dayKey();
  const due = dueReviews([...state.reviews.values()], today);
  const { session } = settings;

  if (attempts.length < CHECKUP && !session && !due.length) return welcome(main, attempts.length > 0);

  const plan = buildPlan({ attempts, settings, today, available: availableDomains() });
  const doneToday = answeredOn(attempts, today);
  const tasks = taskProgress(plan.today, doneToday);
  const left = tasks.reduce((n, t) => n + t.count - t.done, 0) + due.length;
  const days = streak(attempts, today);

  add(main,
    h('h1', left ? `${left} ${left === 1 ? 'question' : 'questions'} to go today` : tasks.length ? 'Done for today' : 'Rest day'),
    h('p.lead', [
      plan.daysLeft > 0 && `${plan.daysLeft} ${plan.daysLeft === 1 ? 'day' : 'days'} until your test on ${formatDay(settings.testDate, { month: 'long', day: 'numeric' })}.`,
      days > 1 && `You’ve studied ${days} days in a row.`,
      !tasks.length && !due.length && 'Nothing is planned, but you can still practice.',
    ].filter(Boolean).join(' ')),
  );
  if (session) {
    add(main, h('div.notice', h('p', `You have a set in progress: ${session.title}, question ${Math.min(session.index + 1, session.questions.length)} of ${session.questions.length}.`), h('a.button.primary', { href: '#/session' }, 'Continue set')));
  }

  const list = h('ul.tasks');
  if (due.length) list.append(task('Retry missed questions', 0, due.length, () => startReview(due.slice(0, 20)), 'Review'));
  for (const t of tasks) {
    const title = t.kind === 'domain' ? t.domain : 'Mixed set';
    const filter = t.kind === 'domain' ? { domain: t.domain } : {};
    list.append(task(title, t.done, t.count, () => startPractice({ title, filter, count: t.count - t.done }), t.done ? 'Continue' : 'Start'));
  }
  if (list.children.length) add(main, list);

  add(main, h('p', settings.planReady
    ? h('a', { href: '#/plan' }, 'Change your plan')
    : ['This assumes 30 minutes a day on weekdays. ', h('a', { href: '#/plan' }, 'Set your test date and schedule')]));
  if (!tasks.length && !due.length) add(main, h('a.button.primary', { href: '#/practice' }, 'Practice anyway'));
}

function task(title, done, count, start, verb) {
  const complete = done >= count;
  return h('li', { class: complete ? 'complete' : null },
    h('div.task-text', h('h2', title), h('p.quiet', complete ? `${count} done` : done ? `${done} of ${count} done` : `${count} ${count === 1 ? 'question' : 'questions'}`)),
    h('span.task-bubbles', { 'aria-hidden': 'true' }, Array.from({ length: count }, (_, i) => bubble(i < done ? true : null))),
    !complete && h('button.primary', { onclick: start, 'aria-label': `${verb}: ${title}` }, verb));
}

function welcome(main, started) {
  const sheet = h('div.hero-sheet', { 'aria-hidden': 'true' }, ['B', 'D', 'A', 'C', 'A'].map((right, i) =>
    h('div.hero-row', h('span', String(i + 1)), ['A', 'B', 'C', 'D'].map((l) => h(`span.bubble.${l === right ? 'right' : 'open'}`, { style: `--i:${i}` }, l)))));
  add(main, h('section.welcome',
    h('div',
      h('h1', started ? 'Pick up where you left off' : 'A free SAT tutor that lives on your computer'),
      h('p.lead', 'Practice, see exactly why an answer was wrong, and get a plan for the areas costing you points. No account, no fees, and it works offline.'),
      h('p', 'Start with the quick check: 14 questions, about 20 minutes, two from each area we cover.'),
      h('div.actions', h('button.primary', { onclick: startCheckup }, 'Take the quick check'), h('a.button', { href: '#/practice' }, 'Choose a skill instead'))),
    sheet));
}
