// The home page: what to do today.
import { add, h } from '../lib/dom.js';
import { dayKey } from '../lib/dates.js';
import { buildPlan, taskProgress } from '../lib/plan.js';
import { dueReviews } from '../lib/review.js';
import { state } from '../lib/store.js';
import { answeredOn, mastery, streak } from '../lib/stats.js';
import { icon } from '../ui/icons.js';
import { meter, plural } from '../ui/rail.js';
import { FULL_BLOOM, rose } from '../ui/rose.js';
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
  const next = tasks.find((t) => t.done < t.count);
  const bloom = Math.min(days, FULL_BLOOM);

  add(main, h('section.hero',
    h('div.hero-text',
      h('h1', left ? `${plural(left, 'question')} to go today` : tasks.length ? 'Done for today' : 'Rest day'),
      h('p.lead', bloom === FULL_BLOOM
        ? `${days} days in a row. Your rose is in full bloom.`
        : days ? `${plural(days, 'day')} in a row. ${plural(FULL_BLOOM - bloom, 'more day')} and your rose is in full bloom.`
          : 'Study today and your rose starts to open, one petal for each day in a row.'),
      session && h('p', `In progress: ${session.title}, question ${Math.min(session.index + 1, session.questions.length)} of ${session.questions.length}.`),
      h('div.actions',
        session ? h('a.button.primary', { href: '#/session' }, 'Continue your set')
          : due.length ? h('button.primary', { onclick: () => startReview(due.slice(0, 20)) }, `Retry ${plural(Math.min(due.length, 20), 'missed question')}`)
            : next ? h('button.primary', { onclick: () => startTask(next) }, next.done ? 'Continue' : 'Start')
              : h('a.button.primary', { href: '#/practice' }, 'Practice anyway'))),
    rose(bloom)));

  const list = h('ul.tasks');
  if (due.length) list.append(task('Retry missed questions', 0, due.length, () => startReview(due.slice(0, 20)), 'Review'));
  for (const t of tasks) {
    list.append(task(titleOf(t), t.done, t.count, () => startTask(t), t.done ? 'Continue' : 'Start'));
  }
  if (list.children.length) add(main, h('h2', 'Today’s plan'), list);

  add(main, h('p', settings.planReady
    ? h('a', { href: '#/plan' }, 'Change your plan')
    : ['This assumes 30 minutes a day on weekdays. ', h('a', { href: '#/plan' }, 'Set your test date and schedule')]));
  if (attempts.length) {
    add(main, h('div.section-head', h('h2', 'Where to focus'), h('a', { href: '#/progress' }, 'All your progress')),
      h('ul.focus-tiles', plan.focus.map((d) => {
        const own = attempts.filter((a) => a.domain === d.name);
        const score = mastery(own);
        return h('li', h('strong', d.name), h('p.quiet', d.tip), meter(score.right, score.size, `${score.percent}% mastery`),
          h('div.area-foot', h('span.quiet', `${score.percent}% mastery`), h('button.quiet-button', { 'aria-label': `Practice ${d.name}`, onclick: () => startPractice({ title: d.name, filter: { domain: d.name } }) }, 'Practice')));
      })));
  }
}

const titleOf = (t) => (t.kind === 'domain' ? t.domain : 'Mixed set');
const startTask = (t) => startPractice({ title: titleOf(t), filter: t.kind === 'domain' ? { domain: t.domain } : {}, count: t.count - t.done });

function task(title, done, count, start, verb) {
  const complete = done >= count;
  return h('li', { class: complete ? 'complete' : null },
    h('div.task-text', h('h3', title), h('p.quiet', complete ? `${count} done` : done ? `${done} of ${count} done` : `${count} ${count === 1 ? 'question' : 'questions'}`)),
    meter(done, count, `${done} of ${count} done`),
    !complete && h('button.primary', { onclick: start, 'aria-label': `${verb}: ${title}` }, verb));
}

function welcome(main, started) {
  add(main,
    h('section.hero.first',
      h('div.hero-text',
        h('h1', started ? 'Pick up where you left off' : 'A free SAT tutor that lives on your computer'),
        h('p.lead', 'Practice, see exactly why an answer was wrong, and get a plan for the areas costing you points. No account, no fees, and it works offline.'),
        h('div.actions', h('button.primary', { onclick: startCheckup }, 'Take the quick check'), h('a.button', { href: '#/practice' }, 'Choose a skill instead')),
        h('p.quiet', 'The quick check is 14 questions, about 20 minutes, two from each area we cover.')),
      rose()),
    h('h2', 'How it works'),
    h('ul.features', [
      ['practice', 'Practice', `${state.bank.length.toLocaleString()} questions, each with a worked solution checked by code.`],
      ['review', 'Review', 'Questions you miss come back after 1, 3, 7 and 14 days, until they stick.'],
      ['progress', 'Progress', 'See your activity, your mastery of each skill, and your own test scores.'],
      ['tutor', 'Tutor', 'Ask an AI tutor that runs on your own computer, even with no internet.'],
    ].map(([page, name, text]) => h('li', h('a', { href: `#/${page}` }, icon(page), h('strong', name)), h('p', text)))));
}
