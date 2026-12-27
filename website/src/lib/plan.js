// Builds the study plan. Plain rules, no model: the same recipe the model's training data
// uses (question-generator/satgen/formats.py), so the page and the tutor agree.
import { addDays, daysBetween, parseDay } from './dates.js';
import { DOMAINS } from './domains.js';
import { accuracy, WINDOW } from './stats.js';

const MINUTES_PER_QUESTION = 1.5;
const ENOUGH = 4; // answers needed before an area's accuracy is worth showing
// Two answers say little, so each area starts as if 4 earlier answers were 60% right. Real
// answers then pull the estimate toward the truth instead of swinging it to 0 or 100.
const PRIOR = { answers: 4, percent: 60 };

/** Areas ordered by how much they are likely costing: how often missed x share of the test. */
export function rankDomains(attempts) {
  return DOMAINS.map((domain) => {
    const own = attempts.filter((a) => a.domain === domain.name);
    const n = Math.min(own.length, WINDOW);
    const estimate = ((accuracy(own) ?? 0) * n + PRIOR.percent * PRIOR.answers) / (n + PRIOR.answers);
    return {
      ...domain,
      percent: own.length >= ENOUGH ? accuracy(own) : null,
      cost: (100 - estimate) * domain.weight,
    };
  }).sort((a, b) => b.cost - a.cost);
}

export function buildPlan({ attempts, settings, today, available }) {
  const { testDate, minutes, studyDays } = settings;
  const ranked = rankDomains(attempts);
  // Only areas we have questions for can become daily practice.
  const practicable = ranked.filter((d) => available.has(d.name));
  const focus = practicable.slice(0, 3);
  const upkeep = practicable.slice(3);

  const daysLeft = testDate ? daysBetween(today, testDate) : null;
  const weeks = daysLeft > 0 ? Math.ceil(daysLeft / 7) : null;
  const questions = Math.max(4, Math.round(minutes / MINUTES_PER_QUESTION));

  return {
    focus,
    upkeep,
    missing: ranked.filter((d) => !available.has(d.name)),
    daysLeft,
    weeks,
    hours: weeks ? Math.round((weeks * studyDays.length * minutes) / 60) : null,
    phases: weeks ? phases(weeks, focus) : [],
    today: tasksOn({ focus, questions, studyDays, day: today }),
    // The next seven days, as they'd go if nothing changed. New answers can change the focus.
    week: Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((day) => ({ day, tasks: tasksOn({ focus, questions, studyDays, day }) })),
  };
}

function tasksOn({ focus, questions, studyDays, day }) {
  const weekday = parseDay(day).getDay();
  if (!studyDays.includes(weekday)) return [];
  // The last study day of the week is a mixed set, so stronger areas stay in practice too.
  const order = studyDays.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  const position = order.indexOf(weekday);
  if (order.length > 1 && position === order.length - 1) return [{ kind: 'mixed', count: questions }];
  const main = focus[position % focus.length];
  const share = Math.round(questions * 0.7);
  return [
    { kind: 'domain', domain: main.name, count: share },
    { kind: 'mixed', count: questions - share },
  ];
}

function phases(weeks, focus) {
  const [a, b, c] = focus.map((d) => d.name);
  if (weeks === 1) return [{ when: 'This week', what: `Take one full practice test early, review every miss, then short sets on ${a}. Rest the day before.` }];
  if (weeks <= 3) {
    return [
      { when: weeks === 2 ? 'Week 1' : 'Weeks 1–2', what: `Work on ${a}, ${b} and ${c}, in that order.` },
      { when: `Week ${weeks}`, what: 'Take one full practice test early, review it, and keep the last day light.' },
    ];
  }
  const half = Math.floor(weeks / 2);
  const span = (from, to) => (from === to ? `Week ${from}` : `Weeks ${from}–${to}`);
  return [
    { when: span(1, half), what: `Learn and drill ${a} and ${b}.` },
    { when: span(half + 1, weeks - 1), what: `Add ${c}. Take a full practice test every other week.` },
    { when: `Week ${weeks}`, what: 'Take one last practice test, go through your misses, and rest the day before.' },
  ];
}

/**
 * How far along each task is. Each answer counts once, for the first task it fits, so finishing
 * the focus set doesn't also tick off the mixed one.
 */
export function taskProgress(tasks, answeredToday) {
  const pool = answeredToday.filter((a) => a.mode !== 'review');
  return tasks.map((task) => {
    let done = 0;
    for (let i = 0; i < pool.length && done < task.count; ) {
      const fits = task.kind === 'domain' ? pool[i].domain === task.domain : true;
      if (fits) {
        pool.splice(i, 1);
        done++;
      } else i++;
    }
    return { ...task, done };
  });
}
