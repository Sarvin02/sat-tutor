import assert from 'node:assert/strict';
import test from 'node:test';
import { parseDay } from '../src/lib/dates.js';
import { levelFor } from '../src/lib/levels.js';
import { buildPlan } from '../src/lib/plan.js';
import { byDate, isScore } from '../src/lib/scores.js';
import { averageTime, bestStreak, mastery } from '../src/lib/stats.js';

const on = (day, over) => ({ at: parseDay(day).getTime() + 3_600_000, correct: true, difficulty: 'easy', ms: 30_000, domain: 'Algebra', ...over });

test('levels: harder questions earn more, and each level takes longer', () => {
  assert.deepEqual(levelFor([]), { level: 1, points: 0, needed: 100 });
  assert.deepEqual(levelFor(Array(10).fill(on('2027-01-01'))), { level: 2, points: 0, needed: 150 });
  assert.deepEqual(levelFor([on('2027-01-01', { difficulty: 'hard' }), on('2027-01-01', { correct: false })]), { level: 1, points: 25, needed: 100 });
});

test('best streak looks at all time and ignores repeats', () => {
  assert.equal(bestStreak([]), 0);
  assert.equal(bestStreak(['2027-01-01', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-09', '2027-01-10'].map((d) => on(d))), 3);
});

test('mastery fills up with practice instead of jumping to 100%', () => {
  assert.equal(mastery([]).percent, 0);
  assert.equal(mastery(Array(2).fill(on('2027-01-01'))).percent, 10);
  assert.equal(mastery([...Array(9).fill(on('2027-01-01', { correct: false })), ...Array(20).fill(on('2027-01-01'))]).percent, 100);
  assert.equal(averageTime([on('2027-01-01'), on('2027-01-01', { ms: 60_000 })]), 45);
});

test('only real section scores are accepted, and they sort by date', () => {
  const score = { kind: 'Practice test', date: '2027-01-02', math: 500, rw: 510 };
  assert.ok(isScore(score));
  for (const bad of [{ math: 505 }, { math: 810 }, { rw: 190 }, { date: 'x' }, { kind: 'Guess' }]) assert.ok(!isScore({ ...score, ...bad }));
  assert.equal(byDate([score, { ...score, date: '2026-12-01' }])[0].date, '2026-12-01');
});

test('the plan shows the next seven days, starting with today', () => {
  const plan = buildPlan({ attempts: [], settings: { testDate: null, minutes: 30, studyDays: [1, 2, 3, 4, 5] }, today: '2027-01-01', available: new Set(['Algebra', 'Advanced Math']) });
  assert.equal(plan.week.length, 7);
  assert.deepEqual(plan.week[0].tasks, plan.today);
  assert.deepEqual(plan.week.filter((d) => !d.tasks.length).map((d) => d.day), ['2027-01-02', '2027-01-03']);
});
