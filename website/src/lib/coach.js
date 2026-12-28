// The coach. Code does the scoring and the planning, then writes a short report card. The model
// reads only that card and puts it into words. Before a student sees its reply, code checks it
// against the card, and anything that doesn't hold up is replaced by `plain`, the same message
// written by rules. That is also what students see when their computer can't run the model.
import { addDays, dayKey, daysBetween, formatDay } from './dates.js';
import { DOMAINS } from './domains.js';
import { choiceText } from './grade.js';
import { groupBy, plural, WINDOW } from './stats.js';

/** What the model is told about its job. The tutor's prompt is separate (see prompts.js). */
export const COACH_PROMPT =
  'You are SAT Coach, a friendly study coach talking to a student. The student sends you a report card. Everything on it is correct. ' +
  'Use only facts and numbers from it. Never add numbers, dates, scores or topics of your own, and never change the plan or its order. ' +
  'Say "you" and "your", never "the student". Give the real reason for things, not just that they are important. ' +
  'Write one short paragraph in warm, plain sentences, with no lists or headings.';

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const inOrder = (days) => [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
export const list = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
const dayNames = (days) => list(inOrder(days).map((d) => WEEKDAYS[d]));

const tally = (attempts, domain) => {
  const recent = attempts.filter((a) => a.domain === domain).slice(-WINDOW);
  return { right: recent.filter((a) => a.correct).length, tried: recent.length };
};
const taskText = (t) => `${plural(t.count, t.kind === 'domain' ? `${t.domain} question` : 'mixed question')}`;

/** Why the rules put an area on the focus list, in words. */
function reasonFor({ right, tried }, { weight, section }) {
  const big = weight >= 25 ? `it is a big part of ${section}` : `it is a smaller part of ${section}`;
  if (!tried) return `you have not tried it yet, and ${big}`;
  const often = right / tried < 0.5 ? 'you miss it often' : right === tried ? 'you got these right so far' : 'you miss some of these';
  return weight >= 25 || right / tried >= 0.5 ? `${often}, and ${big}` : `${often}, even though ${big}`;
}

// ---- The three notes. Each has:
//   job    which note it is
//   card   what the model reads            plain  the same message written by rules
//   ask    what it is asked to do          must   things to mention (any one wording from each list)
//   order  names that have to come up in this order ------------------------------------------

export function planNote({ plan, attempts, settings }) {
  const focus = plan.focus.map((d) => ({ ...d, ...tally(attempts, d.name) })).map((d) => ({ ...d, why: reasonFor(d, d) }));
  const [first, ...others] = focus;
  const when = plan.daysLeft > 0 ? `in ${plan.weeks === 1 ? plural(plan.daysLeft, 'day') : plural(plan.weeks, 'week')}` : null;
  const routine = `${settings.minutes} minutes a day on ${dayNames(settings.studyDays)}`;
  const card = [
    'REPORT CARD',
    `Test date: ${when ?? 'not set yet'}`,
    `Study time: ${routine}`,
    'Focus areas, in the order to study them:',
    ...focus.map((d, i) => `${i + 1}. ${d.name}: ${d.tried ? `${d.right} right out of ${d.tried}` : 'no answers yet'}. Why it is here: ${d.why}. How to study it: ${d.tip}`),
    `Kept fresh with mixed sets: ${list(plan.upkeep.map((d) => d.name))}`,
  ].join('\n');
  return {
    job: 'plan',
    card,
    ask: 'Explain my study plan to me in 3 or 4 sentences. Say which area comes first and the reason it is there, then what comes after it, then one thing to do when I practice the first area.',
    plain: `We start with ${first.name}, because ${first.why}. ${others.length ? `After that come ${list(others.map((d) => d.name))}. ` : ''}`
      + `${first.tip} You have ${routine}${when ? `, and your test is ${when}` : ''}.`,
    must: [[first.name], ['miss', 'wrong', 'big part', 'smaller part', 'tried', 'got']],
    order: focus.map((d) => d.name),
  };
}

/** Needs a few misses before a pattern means anything. */
export const ENOUGH_MISSES = 3;

export function missesNote({ reviews }) {
  if (reviews.length < ENOUGH_MISSES) return null;
  const count = (key) => [...groupBy(reviews.filter((r) => key(r)), key)].map(([name, own]) => [name, own.length]).sort((a, b) => b[1] - a[1]);
  const skills = count((r) => r.question.skill);
  const reasons = count((r) => r.reason);
  const [skill, most] = skills[0];
  const repeated = most > 1 && most > (skills[1]?.[1] ?? 0);
  const why = reasons.length && reasons[0][1] > (reasons[1]?.[1] ?? 0) ? reasons[0][0] : null;
  const examples = [...reviews].filter((r) => r.question.skill === skill && r.question.whyWrong?.[r.response])
    .sort((a, b) => b.missedOn.localeCompare(a.missedOn)).slice(0, 3);
  const advice = why ? ADVICE[why] : 'Tag why you missed each question below, so the pattern gets clearer.';
  const card = [
    'REPORT CARD: missed questions waiting for review',
    `Total missed: ${reviews.length}`,
    `Missed by skill: ${skills.slice(0, 4).map(([name, n]) => `${name}, ${n}`).join('; ')}`,
    reasons.length ? `Reasons you gave: ${reasons.map(([name, n]) => `${name}, ${n}`).join('; ')}` : 'Reasons you gave: none yet',
    `Biggest pattern: ${repeated ? `${skill} is missed the most` : 'no single skill stands out yet'}${why ? `, and the most common reason is "${why}"` : ''}`,
    ...(repeated && examples.length ? [`What went wrong in ${skill}:`, ...examples.map((r) => `- ${r.question.whyWrong[r.response]}`)] : []),
    `Next step: ${advice}`,
  ].join('\n');
  return {
    job: 'misses',
    card,
    ask: 'Tell me the pattern in my missed questions in 2 or 3 sentences, and the next step to take.',
    plain: `${repeated ? `${skill} is your most missed skill, with ${most} of your ${reviews.length} missed questions.` : `Your ${reviews.length} missed questions are spread out, with no single skill standing out yet.`}`
      + `${why ? ` The reason you give most is “${why}”.` : ''} ${advice}`,
    must: repeated ? [[skill]] : [],
    order: [],
  };
}
const ADVICE = {
  'Didn’t know how': 'Read the worked solution first, then try a similar question right away.',
  'Careless mistake': 'Before you check an answer, reread what the question asks for and redo your last step.',
  'Misread it': 'Put the question into your own words before you look at the choices.',
  'Ran out of time': 'Practice in short sets and move on when you get stuck, then come back.',
  Guessed: 'Cross out one choice you can rule out before you pick, and say why it is wrong.',
};

export function todayNote({ plan, tasks, due, days, attempts, today }) {
  const left = tasks.filter((t) => t.done < t.count).map((t) => ({ ...t, count: t.count - t.done }));
  const yesterday = attempts.filter((a) => dayKey(a.at) === addDays(today, -1));
  const first = due ? `retry ${plural(due, 'missed question')}` : left[0] ? `do ${taskText(left[0])}` : null;
  const then = (due ? left : left.slice(1)).map(taskText);
  const state = first ? null : tasks.length ? 'everything planned for today is done' : 'today is a rest day';
  const names = [due ? 'missed question' : null, ...left.map((t) => (t.kind === 'domain' ? t.domain : 'mixed'))].filter(Boolean);
  const card = [
    'REPORT CARD: today',
    `Days in a row studied: ${days}`,
    `Yesterday: ${yesterday.length ? `${yesterday.filter((a) => a.correct).length} right out of ${yesterday.length}` : 'no questions answered'}`,
    first ? `Do first: ${first}` : `Status: ${state}`,
    ...(then.length ? [`Do next: ${list(then)}`] : []),
    ...(plan.daysLeft > 0 ? [`Days until the test: ${plan.daysLeft}`] : []),
  ].join('\n');
  const capital = (s) => s[0].toUpperCase() + s.slice(1);
  return {
    job: 'today',
    card,
    ask: first ? 'Give me a short check-in for today in 2 sentences. Start with what to do first, then say what comes next.' : 'Give me a short check-in for today in 2 sentences. Nothing is left to do, so tell me to rest.',
    plain: first ? `${capital(first)} first${then.length ? `, then do ${list(then)}` : ''}.${days > 1 ? ` You’re on a ${days}-day streak.` : ''}`
      : `${capital(state)}. Rest is part of the plan, so take it.`,
    must: names.length ? [[names[0]]] : [['rest', 'done']],
    order: names,
  };
}

/** After a missed question. The page already shows the checked solution, so there is no `plain`. */
export function mistakeNote({ question: q, response }) {
  const choice = (letter) => (q.format === 'mcq' ? `${letter}) ${choiceText(q, letter)}` : letter);
  const why = q.format === 'mcq' && q.whyWrong?.[response];
  const card = [
    'REPORT CARD: one missed question',
    `Question: ${[q.passage, q.stem].filter(Boolean).join(' ').replace(/\s+/g, ' ')}`,
    `You answered: ${choice(response)}`,
    `Right answer: ${choice(q.answer)}`,
    `What went wrong: ${why || 'not known, because this was a typed answer'}`,
    'Right way to solve it:',
    ...q.steps.map((s) => `- ${s}`),
  ].join('\n');
  return {
    job: 'mistake',
    card,
    ask: why ? 'In 2 sentences, tell me where I went wrong and what to check next time.' : 'In 2 sentences, tell me the step to go back and check, and what to do next time.',
    plain: '',
    must: [],
    order: [],
    // Letters it may name as the answer. Calling the missed choice right is the worst mistake it could make.
    answer: q.answer,
    response,
  };
}

export const NOTES = { plan: planNote, misses: missesNote, today: todayNote };

// One finished example of each note, shown to the model before the real one. Told only in words
// to use the card's reasons, the untrained model still made up its own; an example fixes most of that.
const SHOWN = {
  plan: [`REPORT CARD
Test date: in 5 weeks
Study time: 25 minutes a day on Monday, Wednesday and Saturday
Focus areas, in the order to study them:
1. Problem-Solving and Data Analysis: 3 right out of 11. Why it is here: you miss it often, even though it is a smaller part of Math. How to study it: Work on percentages, rates, unit conversions, tables and scatterplots.
2. Algebra: 7 right out of 13. Why it is here: you miss some of these, and it is a big part of Math. How to study it: Drill linear equations, systems, and turning word problems into equations.
3. Expression of Ideas: 5 right out of 9. Why it is here: you miss some of these, even though it is a smaller part of Reading and Writing. How to study it: For transitions, name how the two sentences relate before you look at the choices.
Kept fresh with mixed sets: Advanced Math and Geometry and Trigonometry`,
  'We start with Problem-Solving and Data Analysis because you miss it often: you got 3 right out of 11. After that comes Algebra, where you miss some and which is a big part of Math, and then Expression of Ideas. When you practice the first area, work on percentages, rates and reading tables.'],
  misses: [`REPORT CARD: missed questions waiting for review
Total missed: 13
Missed by skill: Percentages, 6; Circles, 4; Transitions, 3
Reasons you gave: Guessed, 5; Misread it, 2
Biggest pattern: Percentages is missed the most, and the most common reason is "Guessed"
What went wrong in Percentages:
- This is the amount of the increase, not the new price.
- This takes the percent of the new price instead of the original.
Next step: Cross out one choice you can rule out before you pick, and say why it is wrong.`,
  'Percentages is your biggest pattern, with 6 of your 13 missed questions, and you often mixed up the original price with the new one. The reason you gave most was guessing. Next time, cross out one choice you can rule out before you pick, and say why it is wrong.'],
  mistake: [`REPORT CARD: one missed question
Question: A jacket's price rose 20% to $60. What was the original price?
You answered: B) $48
Right answer: C) $50
What went wrong: This takes 20% off the new price instead of undoing the increase on the original.
Right way to solve it:
- The new price is 1.20 times the original, so 1.20p = 60.
- Divide both sides by 1.20: p = 50.`,
  'You took 20% off the new price, but the 20% was added to the original price, so going backward means dividing by 1.20. Next time, ask yourself which amount the percent was taken from before you calculate.'],
  today: [`REPORT CARD: today
Days in a row studied: 4
Yesterday: 8 right out of 11
Do first: retry 3 missed questions
Do next: 16 Geometry and Trigonometry questions and 7 mixed questions
Days until the test: 35`,
  'You got 8 right out of 11 yesterday, so start today by retrying your 3 missed questions. After that, do 16 Geometry and Trigonometry questions and 7 mixed questions.'],
};

/** The conversation that asks the model for a note. */
export function askFor(note) {
  const [card, reply] = SHOWN[note.job];
  return [
    { role: 'user', content: `${card}\n\n${note.ask}` },
    { role: 'assistant', content: reply },
    { role: 'user', content: `${note.card}\n\n${note.ask}` },
  ];
}

// ---- Checking what the model wrote ---------------------------------------------------------

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const COUNTED = '(?:more |study |missed |mixed |practice )?(?:minutes?|hours?|days?|weeks?|months?|questions?|points?|percent)';
/** Every number in a text, including "three weeks". A lone "one" is usually not a count. */
function numbersIn(text) {
  const words = [...text.toLowerCase().matchAll(new RegExp(`\\b(${NUMBER_WORDS.join('|')})[ -](?=${COUNTED}\\b)`, 'g'))].map((m) => NUMBER_WORDS.indexOf(m[1]));
  return [...(text.match(/\d+(?:[.,/]\d+)*/g) ?? []).map((n) => Number(n.replace(/,/g, ''))), ...words];
}
const plainText = (s) => s.toLowerCase().replace(/[‘’]/g, "'").replace(/[-–]/g, ' ').replace(/\s+/g, ' ');

// The "1." in front of each focus area is not a fact, so it can't back up a number in a reply.
const cardText = (note) => plainText(note.card.replace(/^\d+\. /gm, ''));

/** Lists what is wrong with a reply. An empty list means a student may see it. */
export function problemsWith(reply, note, { skills = [], cutOff = false } = {}) {
  const problems = [];
  const text = plainText(reply);
  const card = cardText(note);
  const words = reply.split(/\s+/).filter(Boolean).length;
  if (cutOff) problems.push('stopped in the middle');
  if (words < 8) problems.push('too short');
  if (words > 140) problems.push('too long');
  if (/^\s*([-*•]|\d+[.)])\s/m.test(reply) || /^#+\s/m.test(reply) || /answer:/i.test(reply)) problems.push('wrong format');
  if (note.answer) {
    const claims = [...reply.matchAll(/\b(?:correct|right) (?:answer|choice)(?: is| was|:)? \**\(?([A-D])\b|\b([A-D])\)? is (?:correct|right)\b/g)].map((m) => m[1] ?? m[2]);
    if (claims.some((letter) => letter !== note.answer)) problems.push('names the wrong answer');
  }
  for (const wordings of note.must) if (!wordings.some((w) => text.includes(plainText(w)))) problems.push(`doesn’t mention ${wordings[0]}`);
  // Names must come up in the card's order. Stopping early is fine, but skipping one is not.
  const places = note.order.map((name) => text.indexOf(plainText(name)));
  const said = places.slice(0, places.findLastIndex((at) => at >= 0) + 1);
  if (said.some((at, i) => at < 0 || at < said[i - 1])) problems.push('changes the order');
  problems.push(...falseClaims(reply, card));
  const names = [...DOMAINS.map((d) => d.name), ...skills];
  for (const name of names) if (text.includes(plainText(name)) && !card.includes(plainText(name))) problems.push(`brings up ${name}`);
  return problems;
}
/** Things that would be wrong in any reply. */
function falseClaims(reply, card) {
  const problems = [];
  const known = new Set(numbersIn(card));
  const invented = numbersIn(reply).filter((n) => !known.has(n));
  if (invented.length) problems.push(`numbers not on the card: ${invented.join(', ')}`);
  for (const [, a, b] of plainText(reply).matchAll(/(\d+) (?:right )?out of (\d+)/g)) if (!card.includes(`${a} right out of ${b}`)) problems.push(`made-up result: ${a} of ${b}`);
  if (/\bthe student\b/i.test(reply)) problems.push('talks about “the student”');
  if (/\b(guarantee|promise)|\breport card\b/i.test(reply)) problems.push('says something it shouldn’t');
  return problems;
}

/** Follow-up questions have no set answer, so only false claims can be caught. */
export const problemsWithAnswer = (reply, note, said = '') => falseClaims(reply, `${cardText(note)} ${plainText(said)}`);
/** The coach never predicts a score, because its questions haven't been measured on real students. */
export const asksForScore = (message) => /\bscores?\b|\b1[0-6]\d0\b/i.test(message);
export const NO_SCORES = 'I can’t predict a score, because these questions haven’t been measured against the real test. For a real estimate, take a full practice test in the College Board’s free Bluebook app.';
export const NOT_SURE = 'I don’t have a reliable answer to that. Your plan above is worked out from your own answers, so it’s the safe thing to follow.';

// ---- Changes to the schedule -----------------------------------------------------------------
// "I have soccer on Tuesdays" becomes a small piece of data, code checks it, and the student
// confirms it before anything moves.

export const CHANGE_PROMPT =
  'You turn a student\'s message into a change to their weekly study schedule. Reply with one line of JSON and nothing else, in this form: ' +
  '{"stop_days": [], "add_days": [], "minutes": null, "test_date": null}. ' +
  'stop_days: weekdays when they are busy or can no longer study. add_days: weekdays that opened up or that they want to start studying. ' +
  'minutes: study minutes per day, only if they give a new amount. test_date: their new test date, copied from the message. ' +
  'Many messages are only questions or news, and do not change the schedule. For those, leave everything empty.';
const EXAMPLES = [
  ['I work every Friday now.', { stop_days: ['Friday'], add_days: [], minutes: null, test_date: null }],
  ['Sundays are free, and I can do an hour a day.', { stop_days: [], add_days: ['Sunday'], minutes: 60, test_date: null }],
  ['I have band on Mondays.', { stop_days: ['Monday'], add_days: [], minutes: null, test_date: null }],
  ['Yesterday I got 40 minutes done, and Saturday went well.', { stop_days: [], add_days: [], minutes: null, test_date: null }],
  ['Make it 25 minutes, and take Thursdays off.', { stop_days: ['Thursday'], add_days: [], minutes: 25, test_date: null }],
  ['Why do I study algebra on Monday?', { stop_days: [], add_days: [], minutes: null, test_date: null }],
  ['They moved my SAT to May 1.', { stop_days: [], add_days: [], minutes: null, test_date: 'May 1' }],
];
export const askForChange = (message) => [
  ...EXAMPLES.flatMap(([said, change]) => [{ role: 'user', content: said }, { role: 'assistant', content: JSON.stringify(change) }]),
  { role: 'user', content: message },
];

const DAY_PATTERNS = [/\bsun(day)?s?\b/i, /\bmon(day)?s?\b/i, /\btue(s|sday|sdays)?\b/i, /\bwed(s|nesday|nesdays)?\b/i, /\bthu(r|rs|rsday|rsdays)?\b/i, /\bfri(day)?s?\b/i, /\bsat(urday|urdays)\b|\bsats?\b(?! (test|exam|score|prep|date))/i];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DATE = new RegExp(`\\b(${MONTHS.join('|')})[a-z]*\\.? (\\d{1,2})(?:st|nd|rd|th)?\\b|\\b(\\d{1,2})/(\\d{1,2})\\b`, 'i');

/** The weekdays a message names, counting "weekends" and "weekdays". */
function daysNamed(message) {
  const days = new Set(DAY_PATTERNS.flatMap((p, i) => (p.test(message) ? [i] : [])));
  if (/\bweekends?\b/i.test(message)) [0, 6].forEach((d) => days.add(d));
  if (/\bweekdays?\b|\bschool (days|nights)\b/i.test(message)) [1, 2, 3, 4, 5].forEach((d) => days.add(d));
  if (/\bevery ?day\b/i.test(message)) [0, 1, 2, 3, 4, 5, 6].forEach((d) => days.add(d));
  return days;
}
/** The minutes a day a message names. */
function minutesNamed(message) {
  const text = message.toLowerCase();
  const found = [...text.matchAll(/(\d+(?:\.\d+)?)\s*-?\s*(hours?|hrs?|h\b|minutes?|mins?|m\b)/g)].map((m) => Number(m[1]) * (m[2].startsWith('h') ? 60 : 1));
  if (/\b(an|one) hour and a half\b/.test(text)) found.push(90);
  else if (/\bhalf an hour\b|\bhalf hour\b/.test(text)) found.push(30);
  else if (/\b(an|one) hour\b/.test(text)) found.push(60);
  if (/\btwo hours\b/.test(text)) found.push(120);
  return found;
}
function dateNamed(message, today) {
  const m = message.match(DATE);
  if (!m) return null;
  const month = m[1] ? MONTHS.indexOf(m[1].toLowerCase()) + 1 : Number(m[3]);
  const day = Number(m[2] ?? m[4]);
  const key = (year) => `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const year = Number(today.slice(0, 4));
  const next = [key(year), key(year + 1)].find((k) => k > today);
  // "February 31" would silently become a day in March, so check that it survives a round trip.
  return month >= 1 && month <= 12 && addDays(next, 0) === next ? next : null;
}

const REQUEST = /\b(can|could|make|move|add|change|switch|drop|remove|skip|please|instead)\b/i;
/** Whether a message is worth the extra model call: it names a day, a time or a date, and isn't just a question. */
export const mayBeChange = (message) =>
  (daysNamed(message).size > 0 || minutesNamed(message).length > 0 || DATE.test(message)) && (!message.includes('?') || REQUEST.test(message));
/** "I can't today" is about one day, and the schedule is weekly, so it changes nothing. */
export const isOneOff = (message) => /\b(today|tonight|tomorrow|this (week|weekend|(mon|tues|wednes|thurs|fri|satur|sun)day)|next (mon|tues|wednes|thurs|fri|satur|sun)day)\b/i.test(message);

/**
 * Reads the model's JSON and keeps only what the student's own words back up.
 * Returns { settings, says } or null when there is nothing safe to change.
 */
export function readChange(reply, message, settings, today) {
  let data;
  try {
    data = JSON.parse(reply.match(/\{[\s\S]*\}/)[0]);
  } catch {
    return null;
  }
  const named = daysNamed(message);
  const days = (names) => (Array.isArray(names) ? names : []).flatMap((n) => [...daysNamed(String(n))]).filter((d) => named.has(d));
  const stop = days(data?.stop_days).filter((d) => settings.studyDays.includes(d));
  const start = days(data?.add_days).filter((d) => !settings.studyDays.includes(d) && !stop.includes(d));
  const changes = {};
  const says = [];
  const studyDays = inOrder([...new Set([...settings.studyDays.filter((d) => !stop.includes(d)), ...start])]);
  if ((stop.length || start.length) && studyDays.length) {
    changes.studyDays = studyDays;
    if (stop.length) says.push(`stop studying on ${dayNames(stop)}`);
    if (start.length) says.push(`study on ${dayNames(start)}`);
  }
  const minutes = Number(data?.minutes);
  if (minutes >= 10 && minutes <= 180 && minutes !== settings.minutes && minutesNamed(message).includes(minutes)) {
    changes.minutes = minutes;
    says.push(`study ${minutes} minutes a day`);
  }
  const date = data?.test_date && dateNamed(message, today);
  if (date && date !== settings.testDate && daysBetween(today, date) > 0) {
    changes.testDate = date;
    says.push(`set your test date to ${formatDay(date, { month: 'long', day: 'numeric', year: 'numeric' })}`);
  }
  return says.length ? { settings: changes, says: list(says) } : null;
}
