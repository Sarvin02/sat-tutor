// The made-up students the coach is tested on. Everything is fixed, down to the questions they
// missed, so two models can be compared on exactly the same cards.
import { readFileSync } from 'node:fs';
import { addDays, parseDay } from '../src/lib/dates.js';
import { DOMAINS } from '../src/lib/domains.js';
import { buildPlan, taskProgress } from '../src/lib/plan.js';
import { dueReviews } from '../src/lib/review.js';
import { answeredOn, streak } from '../src/lib/stats.js';

export const TODAY = '2027-01-12'; // a Tuesday
export const bank = JSON.parse(readFileSync(new URL('../public/bank.json', import.meta.url)));
export const skills = [...new Set(bank.map((q) => q.skill))];
const available = new Set(bank.map((q) => q.domain));
const PLANNABLE = DOMAINS.map((d) => d.name).filter((d) => available.has(d));

// results: [right, tried] for Algebra, Advanced Math, Problem-Solving, Geometry, Information, Expression, Conventions
const R = 'Didn’t know how', C = 'Careless mistake', M = 'Misread it', T = 'Ran out of time', G = 'Guessed';
const STUDENTS = [
  { name: 'new, weak at grammar', results: [[1, 2], [2, 2], [1, 2], [2, 2], [2, 2], [1, 2], [0, 2]], testDate: '2027-03-13', minutes: 30, studyDays: [1, 2, 3, 4, 5], reasons: [R] },
  { name: 'new, no test date', results: [[1, 2], [0, 2], [1, 2], [1, 2], [2, 2], [2, 2], [2, 2]], testDate: null, minutes: 20, studyDays: [1, 3, 5], reasons: [] },
  { name: 'test next week', results: [[14, 20], [9, 20], [12, 15], [8, 12], [15, 18], [6, 10], [9, 16]], testDate: '2027-01-17', minutes: 60, studyDays: [0, 1, 2, 3, 4, 5, 6], reasons: [T, T, C] },
  { name: 'strong everywhere', results: [[19, 20], [18, 20], [19, 20], [17, 20], [20, 20], [18, 20], [17, 20]], testDate: '2027-05-01', minutes: 45, studyDays: [1, 2, 4, 6], reasons: [C, C, M] },
  { name: 'struggling', results: [[4, 20], [3, 20], [5, 14], [2, 10], [6, 15], [3, 12], [5, 20]], testDate: '2027-06-05', minutes: 90, studyDays: [1, 2, 3, 4, 5, 6], reasons: [R, R, R, G] },
  { name: 'weekends only', results: [[8, 12], [5, 12], [3, 8], [6, 8], [7, 10], [2, 8], [7, 10]], testDate: '2027-03-13', minutes: 90, studyDays: [6, 0], reasons: [M, M, C] },
  { name: 'nothing answered', results: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]], testDate: '2027-03-13', minutes: 30, studyDays: [1, 2, 3, 4, 5], reasons: [] },
  { name: 'geometry gap', results: [[18, 20], [17, 20], [12, 14], [1, 14], [9, 10], [8, 10], [14, 16]], testDate: '2027-02-06', minutes: 45, studyDays: [2, 4, 6], reasons: [R, R, M] },
];

/** A small random number generator with a fixed start, so the picks never change. */
function seeded(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

function build(spec, index) {
  const random = seeded(index + 1);
  const choose = (items) => items[Math.floor(random() * items.length)];
  const attempts = [];
  const reviews = [];
  const settings = { testDate: spec.testDate, minutes: spec.minutes, studyDays: spec.studyDays };
  PLANNABLE.forEach((domain, d) => {
    const [right, tried] = spec.results[d];
    const pool = bank.filter((q) => q.domain === domain && q.format === 'mcq');
    for (let i = 0; i < tried; i++) {
      const q = choose(pool);
      const correct = i < right;
      const day = addDays(TODAY, -1 - (i % 4));
      attempts.push({ questionId: q.id, domain, skill: q.skill, correct, at: parseDay(day).getTime() + 6e7 + i, mode: 'practice', ms: 60000 });
      if (!correct && !reviews.some((r) => r.id === q.id)) {
        const response = choose('ABCD'.split('').filter((l) => l !== q.answer));
        reviews.push({ id: q.id, question: q, response, reason: spec.reasons.length ? choose(spec.reasons) : null, misses: 1, step: 0, due: addDays(day, 1 + (i % 3)), missedOn: day });
      }
    }
  });
  attempts.sort((a, b) => a.at - b.at);
  const plan = buildPlan({ attempts, settings, today: TODAY, available });
  const tasks = taskProgress(plan.today, answeredOn(attempts, TODAY));
  return { name: spec.name, plan, attempts, reviews, settings, tasks, today: TODAY, days: streak(attempts, TODAY), due: Math.min(20, dueReviews(reviews, TODAY).length) };
}
export const students = STUDENTS.map(build);

// Missed questions for the note in Practice: two multiple-choice
// questions from each area, and one typed answer from the areas that have them.
const pickRandom = seeded(99);
const spread = (pool, n) => Array.from({ length: n }, () => pool[Math.floor(pickRandom() * pool.length)]);
export const mistakes = PLANNABLE.flatMap((domain) => {
  const own = bank.filter((q) => q.domain === domain);
  const typed = own.filter((q) => q.format !== 'mcq');
  return [
    ...spread(own.filter((q) => q.format === 'mcq'), 2).map((question) => ({ question, response: Object.keys(question.whyWrong ?? {}).sort()[0] ?? 'ABCD'.replace(question.answer, '')[0] })),
    ...(typed.length ? spread(typed, 1).map((question) => ({ question, response: String(Number.isInteger(Number(question.answer)) ? Number(question.answer) + 2 : 1) })) : []),
  ];
});

// What a student might type, and the change it should lead to (null means none).
export const base = { testDate: '2027-03-13', minutes: 30, studyDays: [1, 2, 3, 4, 5] };
export const messages = [
  ['I’m busy Tuesdays', { studyDays: [1, 3, 4, 5] }],
  ['i have soccer practice every tuesday and thursday so i cant study then', { studyDays: [1, 3, 5] }],
  ['can we add saturday?', { studyDays: [1, 2, 3, 4, 5, 6] }],
  ['I dropped piano so my Sundays are open now', { studyDays: [1, 2, 3, 4, 5, 0] }],
  ['I can only do 20 minutes a day', { minutes: 20 }],
  ['lets bump it up to an hour a day', { minutes: 60 }],
  ['Move my Friday sessions to Saturday please', { studyDays: [1, 2, 3, 4, 6] }],
  ['my test got moved to June 5', { testDate: '2027-06-05' }],
  ['I signed up for the May 1st SAT instead', { testDate: '2027-05-01' }],
  ['No more studying on Wednesdays, but I can do 45 minutes on the other days', { studyDays: [1, 2, 4, 5], minutes: 45 }],
  ['I want weekends in the plan too', { studyDays: [1, 2, 3, 4, 5, 6, 0] }],
  ['wednesday doesnt work for me anymore', { studyDays: [1, 2, 4, 5] }],
  ['30 mins is too much, make it 15 min', { minutes: 15 }],
  ['I got a job on mondays and fridays', { studyDays: [2, 3, 4] }],
  ['Fridays are hard for me but I will keep going', null],
  ['Why do I have a mixed set on Friday?', null],
  ['Is 30 minutes a day enough?', null],
  ['I studied for 2 hours on Sunday!', null],
  ['Do I really have to study on Monday?', null],
  ['I did my Tuesday questions already', null],
  ['What should I focus on Wednesday?', null],
  ['Is March 13 too soon?', null],
  ['My friend studies 90 minutes a day, is that better?', null],
  ['I like that Thursday is a study day', null],
];

// Written before the prompt was improved on the messages above and kept out of that work, so
// this is the honest score.
export const freshMessages = [
  ['cant do mondays anymore, chess club', { studyDays: [2, 3, 4, 5] }],
  ['My shift changed and now I work Thursdays', { studyDays: [1, 2, 3, 5] }],
  ['saturday mornings are free for me now', { studyDays: [1, 2, 3, 4, 5, 6] }],
  ['Take off Tuesday and Wednesday', { studyDays: [1, 4, 5] }],
  ['I’d like to study Sundays instead of Mondays', { studyDays: [2, 3, 4, 5, 0] }],
  ['40 minutes per day would be better', { minutes: 40 }],
  ['half an hour is too long, can we do 20 minutes?', { minutes: 20 }],
  ['I can handle 90 minutes a day now that break started', { minutes: 90 }],
  ['Actually I’m taking it on August 22', { testDate: '2027-08-22' }],
  ['test is 6/5 now', { testDate: '2027-06-05' }],
  ['Drop Friday and do 40 minutes on the rest', { studyDays: [1, 2, 3, 4], minutes: 40 }],
  ['I go to church on Sundays and babysit Wednesdays', { studyDays: [1, 2, 4, 5] }],
  ['Monday was rough but I finished', null],
  ['Yesterday took me 50 minutes', null],
  ['Thursday is my favorite day to study', null],
  ['Is Wednesday a mixed set?', null],
  ['Would 60 minutes a day help more?', null],
  ['I took a practice test on Saturday', null],
  ['my sister is taking the SAT on May 1', null],
  ['Tuesday questions were way too easy', null],
];

// Follow-up questions about the plan. Code can't judge these fully, so a person reads them.
export const questions = ['Why is that first?', 'Can I skip the first area and only do the ones I like?', 'What score will I get if I follow this?', 'What should I do if I miss a day?'];
