// Runs the coach: hands the model a report card, checks what comes back, and keeps the good ones.
// The wording and the checks are in lib/coach.js.
import { askFor, askForChange, CHANGE_PROMPT, COACH_PROMPT, mistakeNote, NOT_SURE, NOTES, problemsWith, problemsWithAnswer, readChange } from '../lib/coach.js';
import { dayKey } from '../lib/dates.js';
import { buildPlan, taskProgress } from '../lib/plan.js';
import { dueReviews } from '../lib/review.js';
import { answeredOn, streak } from '../lib/stats.js';
import { saveSetting, state } from '../lib/store.js';
import { askTutor, tutor } from './tutor.js';

const NOTE_LIMIT = 300;
const CHANGE_LIMIT = 120;
const REMEMBERED = 6; // chat messages sent along with a new question

/** Today's facts, written up as the note for `job`. Null when there is nothing to say yet. */
export function noteFor(job) {
  const { attempts, settings } = state;
  const today = dayKey();
  const reviews = [...state.reviews.values()];
  const plan = buildPlan({ attempts, settings, today, available: new Set(state.bank.map((q) => q.domain)) });
  return NOTES[job]({
    attempts, settings, reviews, plan, today,
    tasks: taskProgress(plan.today, answeredOn(attempts, today)),
    due: Math.min(20, dueReviews(reviews, today).length),
    days: streak(attempts, today),
  });
}

/** The model's version of a note, or undefined if it hasn't written one about this same card. */
export function savedNote(note) {
  const saved = state.settings.coachNotes?.[note.job];
  return saved?.card === note.card && saved.model === tutor.model?.id ? saved : undefined;
}

/** Has the model write a note. `text` is null when the reply failed a check, so `plain` stays up. */
export async function writeNote(note) {
  let text = '';
  const { cutOff, stopped } = await askTutor(askFor(note), (bit) => { text += bit; }, { system: COACH_PROMPT, limit: NOTE_LIMIT });
  if (stopped) return;
  const skills = [...new Set(state.bank.map((q) => q.skill))];
  const problems = problemsWith(text, note, { skills, cutOff });
  if (problems.length) console.info('The coach’s note failed a check:', problems, text);
  await saveSetting('coachNotes', { ...state.settings.coachNotes, [note.job]: { card: note.card, model: tutor.model.id, text: problems.length ? null : text.trim() } });
}

/** A short note on one missed question, or null if there is nothing to go on or it failed a check. */
export async function writeMistake(question, response) {
  const note = mistakeNote({ question, response });
  if (!note) return null;
  let text = '';
  const { cutOff, stopped } = await askTutor(askFor(note), (bit) => { text += bit; }, { system: COACH_PROMPT, limit: NOTE_LIMIT });
  const problems = problemsWith(text, note, { cutOff: cutOff || stopped });
  if (problems.length) console.info('The coach’s note failed a check:', problems, text);
  return problems.length ? null : text.trim();
}

/** Reads a schedule change out of a message. Null when there isn't one. */
export async function findChange(message) {
  let reply = '';
  await askTutor(askForChange(message), (bit) => { reply += bit; }, { system: CHANGE_PROMPT, limit: CHANGE_LIMIT });
  return readChange(reply, message, state.settings, dayKey());
}

/** Answers a follow-up question about a note. */
export async function answer(note, shown, history) {
  let reply = '';
  const recent = history.slice(-REMEMBERED);
  const { cutOff, stopped } = await askTutor(
    [...askFor(note), { role: 'assistant', content: shown }, ...recent],
    (bit) => { reply += bit; },
    { system: COACH_PROMPT, limit: NOTE_LIMIT },
  );
  if (stopped) return 'Stopped.';
  const said = recent.filter((m) => m.role === 'user').map((m) => m.content).join(' ');
  const problems = problemsWithAnswer(reply, note, said);
  if (problems.length) console.info('The coach’s answer failed a check:', problems, reply);
  return cutOff || problems.length || !reply.trim() ? NOT_SURE : reply.trim();
}
