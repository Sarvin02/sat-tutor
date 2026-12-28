import assert from 'node:assert/strict';
import test from 'node:test';
import { bank, base, mistakes, skills, students, TODAY } from '../coach-eval/students.mjs';
import { asksForScore, askFor, isOneOff, mayBeChange, mistakeNote, NOTES, problemsWith, problemsWithAnswer, readChange } from '../src/lib/coach.js';

const named = (name) => students.find((s) => s.name === name);
const check = (reply, note) => problemsWith(reply, note, { skills });

test('the rules-only notes pass the same checks as the model’s', () => {
  for (const s of students) {
    for (const [job, write] of Object.entries(NOTES)) {
      const note = write(s);
      if (note) assert.deepEqual(check(note.plain, note), [], `${s.name}, ${job}: ${note.plain}`);
      assert.ok(!note || !/undefined|null|NaN/.test(note.card + note.plain));
    }
  }
});

test('the example replies the model is shown pass the checks on their own cards', () => {
  const orders = {
    plan: ['Problem-Solving and Data Analysis', 'Algebra', 'Expression of Ideas'],
    misses: [],
    today: ['missed question', 'Geometry and Trigonometry', 'mixed'],
  };
  for (const [job, order] of Object.entries(orders)) {
    const note = NOTES[job](students[0]);
    const [example, reply] = askFor(note);
    assert.deepEqual(check(reply.content, { ...note, card: example.content, must: [], order }), [], job);
  }
});

// Real replies from the untrained model, each wrong in its own way.
test('false replies are caught', () => {
  const grammar = named('new, weak at grammar');
  const misses = NOTES.misses(grammar);
  assert.match(check('Form, Structure, and Sense is your biggest pattern, with 4 of your 5 missed questions. Next time, read the worked solution first.', misses).join(), /numbers not on the card: 4/);
  const weekend = NOTES.plan(named('weekends only'));
  const [a, , c] = weekend.order;
  assert.match(check(`You start with ${a} because you miss it often and it's a big part of the test. Next is ${c}, where you miss some.`, weekend).join(), /changes the order/);
  const plan = NOTES.plan(grammar);
  assert.match(check('The student starts with Standard English Conventions because they miss it often. After that comes Algebra.', plan).join(), /the student/);
  assert.match(check('You start with Standard English Conventions, as it is crucial. Next, Algebra builds on this, and then Advanced Math.', plan).join(), /doesn’t mention miss/);
  assert.match(problemsWithAnswer('You will get a score of 30 out of 30 if you follow this plan.', plan).join(), /made-up result/);
  assert.match(check('You start with Standard English Conventions because you miss it often. Study it for three weeks, then Algebra.', plan).join(), /numbers not on the card: 3/);
});

test('the note on a missed question can’t call a wrong choice right, and needs a checked reason', () => {
  const note = mistakeNote(mistakes[0]);
  const other = 'ABCD'.replace(note.answer, '')[0];
  const reply = (letter) => `You mixed up the two amounts in the question. The correct answer is ${letter}, so check that first.`;
  assert.deepEqual(check(reply(note.answer), note), []);
  assert.match(check(reply(other), note).join(), /names the wrong answer/);
  assert.equal(mistakeNote({ question: bank.find((q) => q.format !== 'mcq'), response: '1' }), null);
});

test('a schedule change needs the student’s own words behind it', () => {
  const read = (message, change) => readChange(JSON.stringify({ stop_days: [], add_days: [], minutes: null, test_date: null, ...change }), message, base, TODAY)?.settings ?? null;
  assert.deepEqual(read('no more tuesdays', { stop_days: ['Tuesday'] }), { studyDays: [1, 3, 4, 5] });
  assert.equal(read('no more tuesdays', { stop_days: ['Friday'] }), null); // never said Friday
  assert.equal(read('a bit longer each day', { minutes: 60 }), null); // never said how long
  assert.deepEqual(read('an hour a day', { minutes: 60 }), { minutes: 60 });
  assert.equal(read('no weekdays', { stop_days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'] }), null); // needs one day
  assert.deepEqual(read('its on June 5th', { test_date: 'June 5th' }), { testDate: '2027-06-05' });
  assert.deepEqual(read('its on January 5', { test_date: 'January 5' }), { testDate: '2028-01-05' });
  assert.equal(read('its on February 31', { test_date: 'February 31' }), null);
  for (const junk of ['', 'Sure!', '{oops', 'null', '[]', '{"stop_days": "x"}']) assert.equal(readChange(junk, 'no tuesdays', base, TODAY), null);
});

test('only messages about the schedule are read as changes', () => {
  assert.ok(mayBeChange('can we add saturday?') && mayBeChange('45 min a day') && mayBeChange('test moved to May 1'));
  assert.ok(!mayBeChange('Why is that first?') && !mayBeChange('Why do I have a mixed set on Friday?'));
  assert.ok(isOneOff('I can’t study this Tuesday') && !isOneOff('I can’t study Tuesdays'));
  assert.ok(asksForScore('Will I get a 1400?') && !asksForScore('Why is that first?'));
});
