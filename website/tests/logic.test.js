import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { DOMAINS } from '../src/lib/domains.js';
import { isCorrect, isGradable } from '../src/lib/grade.js';
import { pickCheckup, pickQuestions, suitedDifficulty } from '../src/lib/pick.js';
import { buildPlan, taskProgress } from '../src/lib/plan.js';
import { dueReviews, nextReview } from '../src/lib/review.js';
import { accuracy, streak } from '../src/lib/stats.js';
import { addDays, daysBetween } from '../src/lib/dates.js';
import { chatAboutQuestion, SYSTEM_PROMPT } from '../src/lib/prompts.js';

const bank = JSON.parse(readFileSync(new URL('../public/bank.json', import.meta.url)));
const generator = new URL('../../question-generator/', import.meta.url);
const domains = [...new Set(bank.map((q) => q.domain))];
const attempt = (over) => ({ questionId: 'x', domain: 'Algebra', skill: 's', correct: true, at: 0, mode: 'practice', ...over });

test('every answer key in the bank is marked right, and every other choice wrong', () => {
  for (const q of bank) {
    if (q.format === 'mcq') {
      for (const letter of 'ABCD') assert.equal(isCorrect(q, letter), letter === q.answer, q.id);
    } else for (const a of q.accepted) assert.ok(isGradable(q, a) && isCorrect(q, a), `${q.id} ${a}`);
  }
});

test('grid-in answers: equal values count, near misses and junk do not', () => {
  const q = { format: 'spr', accepted: ['2/3', '.6666', '.6667', '0.666', '0.667'] };
  for (const good of ['2/3', '4/6', '.6667', ' 0.667 ']) assert.ok(isCorrect(q, good), good);
  for (const bad of ['0.66', '.67', '3/2', '-2/3', '']) assert.ok(!isCorrect(q, bad), bad);
  for (const junk of ['', 'abc', '1/0', '.', '-', '1 1/2/3', '2x']) assert.ok(!isGradable(q, junk), junk);
  assert.ok(isCorrect({ format: 'spr', accepted: ['-0.5'] }, '−1/2'));
  assert.ok(isCorrect({ format: 'spr', accepted: ['1200'] }, '1,200'));
});

test('held-out test questions never reach the site', () => {
  const held = readFileSync(new URL('data/questions_test.jsonl', generator), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const text = (q) => JSON.stringify([q.passage ?? '', q.stem, q.choices ?? []]);
  const ours = new Set(bank.map(text));
  assert.equal(held.filter((q) => ours.has(text(q))).length, 0);
});

test('area names match the bank', () => {
  for (const d of domains) assert.ok(DOMAINS.some((x) => x.name === d), d);
});

test('a set mixes question types, skips answered ones and respects filters', () => {
  const set = pickQuestions(bank, { filter: { domain: 'Algebra' }, count: 6 });
  assert.equal(set.length, 6);
  assert.ok(set.every((q) => q.domain === 'Algebra'));
  assert.equal(new Set(set.map((q) => q.template)).size, 6);
  const hard = bank.filter((q) => q.skill === 'Transitions' && q.difficulty === 'hard');
  const attempts = hard.slice(1).map((q) => attempt({ questionId: q.id, skill: 'other' }));
  const [next] = pickQuestions(bank, { filter: { skill: 'Transitions' }, difficulty: 'hard', count: 1, attempts });
  assert.equal(next.id, hard[0].id);
});

test('check-up covers every area twice without repeats', () => {
  const set = pickCheckup(bank, domains);
  assert.equal(set.length, domains.length * 2);
  assert.equal(new Set(set.map((q) => q.id)).size, set.length);
});

test('difficulty follows recent results', () => {
  const run = (...results) => results.map((correct) => attempt({ correct }));
  assert.equal(suitedDifficulty(run(true), 's'), 'medium');
  assert.equal(suitedDifficulty(run(true, true, true, true), 's'), 'hard');
  assert.equal(suitedDifficulty(run(false, false, true), 's'), 'easy');
});

test('a missed question comes back after 1, 3, 7 and 14 days, then leaves', () => {
  const question = { id: 'q' };
  let entry = nextReview(undefined, { question, response: 'A', correct: false, today: '2027-01-01' });
  assert.equal(entry.due, '2027-01-02');
  assert.equal(dueReviews([entry], '2027-01-01').length, 0);
  const early = nextReview(entry, { question, correct: true, today: '2027-01-01' });
  assert.equal(early.step, 0);
  for (const gap of [3, 7, 14]) {
    const today = entry.due;
    entry = nextReview(entry, { question, correct: true, today });
    assert.equal(daysBetween(today, entry.due), gap);
  }
  const missed = nextReview(entry, { question, response: 'B', correct: false, today: entry.due });
  assert.deepEqual([missed.step, missed.misses], [0, 2]);
  assert.equal(nextReview(entry, { question, correct: true, today: entry.due }), null);
  assert.equal(nextReview(undefined, { question, correct: true, today: '2027-01-01' }), null);
});

test('streaks and accuracy', () => {
  const on = (y, m, d) => attempt({ at: new Date(y, m, d, 12).getTime() });
  const days = [on(2027, 0, 1), on(2027, 0, 2), on(2027, 0, 3)];
  assert.equal(streak(days, '2027-01-03'), 3);
  assert.equal(streak(days, '2027-01-04'), 3);
  assert.equal(streak(days, '2027-01-05'), 0);
  assert.equal(accuracy([]), null);
  const improved = [...Array(20).fill(attempt({ correct: false })), ...Array(20).fill(attempt({}))];
  assert.equal(accuracy(improved), 100);
  assert.equal(addDays('2027-03-13', 2), '2027-03-15'); // across a clock change
});

test('the plan puts the costliest area first and spells out the weeks', () => {
  const attempts = [
    ...Array(5).fill(attempt({ domain: 'Algebra', correct: true })),
    ...Array(5).fill(attempt({ domain: 'Advanced Math', correct: false })),
  ];
  const settings = { testDate: '2027-03-13', minutes: 30, studyDays: [1, 2, 3, 4, 5] };
  const plan = buildPlan({ attempts, settings, today: '2027-01-04', available: new Set(domains) }); // a Monday
  assert.equal(plan.focus[0].name, 'Advanced Math');
  assert.deepEqual(plan.missing.map((d) => d.name), ['Craft and Structure']);
  assert.equal(plan.weeks, 10);
  assert.deepEqual(plan.today, [{ kind: 'domain', domain: 'Advanced Math', count: 14 }, { kind: 'mixed', count: 6 }]);
  const at = (today) => buildPlan({ attempts, settings, today, available: new Set(domains) }).today;
  assert.deepEqual(at('2027-01-08'), [{ kind: 'mixed', count: 20 }]); // Friday
  assert.deepEqual(at('2027-01-09'), []); // Saturday off
  for (const testDate of ['2027-01-05', '2027-01-15', '2027-01-25', '2027-02-01', '2027-01-01', null]) {
    const p = buildPlan({ attempts, settings: { ...settings, testDate }, today: '2027-01-04', available: new Set(domains) });
    assert.ok(!JSON.stringify(p.phases).includes('undefined'));
  }
});

test('an answer ticks off one task only, and reviews tick off none', () => {
  const tasks = [{ kind: 'domain', domain: 'Algebra', count: 2 }, { kind: 'mixed', count: 2 }];
  const answered = [attempt({}), attempt({}), attempt({ domain: 'Boundaries' }), attempt({ mode: 'review' })];
  assert.deepEqual(taskProgress(tasks, answered).map((t) => t.done), [2, 1]);
});

test('chats use the training prompt and training question layout', () => {
  assert.ok(SYSTEM_PROMPT.startsWith('You are SAT Coach'));
  const examples = readFileSync(new URL('data/train.jsonl', generator), 'utf8').trim().split('\n').slice(0, 3000).map((l) => JSON.parse(l));
  assert.equal(examples[0].messages[0].content, SYSTEM_PROMPT);
  // Rebuild a real training example from the bank and compare it word for word.
  const sample = examples.find((e) => e.task === 'explain_mistake' && /\n\nI picked [A-D]\. Why is that wrong\?$/.test(e.messages[1].content));
  const q = bank.find((x) => x.id === sample.source_id);
  const pick = sample.messages[1].content.match(/I picked ([A-D])\./)[1];
  assert.deepEqual(
    chatAboutQuestion(q, pick, false).messages.map((m) => m.content),
    sample.messages.slice(1).map((m) => m.content),
  );
});
