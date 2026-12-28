// The app's memory. Loaded once at start, kept in `state`, and every change is saved.
import * as db from './db.js';
import { dayKey } from './dates.js';
import { isCorrect } from './grade.js';
import { nextReview } from './review.js';
import { isScore } from './scores.js';

const DEFAULTS = {
  testDate: null,
  minutes: 30,
  studyDays: [1, 2, 3, 4, 5],
  theme: 'auto',
  modelId: null,
  planReady: false,
  layouts: {}, // how the student arranged the pages (see layout.js)
  coachNotes: {}, // the coach's last note of each kind, so it isn't written again on every visit
  scores: [], // test scores typed in on the Progress page
  session: null, // the practice set in progress, so closing the tab doesn't lose it
};

export const state = { settings: { ...DEFAULTS }, attempts: [], reviews: new Map(), chats: new Map(), bank: [] };

export async function loadState() {
  const [settings, attempts, reviews, chats] = await Promise.all(['settings', 'attempts', 'reviews', 'chats'].map(db.getAll));
  state.settings = { ...DEFAULTS, ...Object.fromEntries(settings.map((s) => [s.key, s.value])) };
  state.attempts = attempts.sort((a, b) => a.at - b.at);
  state.reviews = new Map(reviews.map((r) => [r.id, r]));
  state.chats = new Map(chats.map((c) => [c.id, c]));
}

export async function loadBank() {
  const response = await fetch('./bank.json');
  if (!response.ok) throw new Error(`The question bank did not load (${response.status}).`);
  state.bank = await response.json();
}

export async function saveSetting(key, value) {
  state.settings[key] = value;
  await db.put('settings', { key, value });
}

export async function recordAnswer({ question, response, ms, mode }) {
  const at = Date.now();
  const correct = isCorrect(question, response);
  const attempt = {
    id: crypto.randomUUID(),
    questionId: question.id,
    section: question.section,
    domain: question.domain,
    skill: question.skill,
    difficulty: question.difficulty,
    response,
    correct,
    ms,
    at,
    mode,
  };
  state.attempts.push(attempt);
  const before = state.reviews.get(question.id);
  const after = nextReview(before, { question, response, correct, today: dayKey(at) });
  const saves = [db.put('attempts', attempt)];
  if (after) {
    state.reviews.set(question.id, after);
    saves.push(db.put('reviews', after));
  } else if (before) {
    state.reviews.delete(question.id);
    saves.push(db.remove('reviews', question.id));
  }
  await Promise.all(saves);
  return correct;
}

export async function setReason(questionId, reason) {
  const entry = state.reviews.get(questionId);
  if (!entry) return;
  entry.reason = reason;
  await db.put('reviews', entry);
}

export async function dropReview(questionId) {
  state.reviews.delete(questionId);
  await db.remove('reviews', questionId);
}

export async function saveChat(chat) {
  state.chats.set(chat.id, chat);
  await db.put('chats', chat);
}
export async function deleteChat(id) {
  state.chats.delete(id);
  await db.remove('chats', id);
}

// ---- Backup file -----------------------------------------------------------------------

export function exportBackup() {
  const settings = Object.entries(state.settings)
    .filter(([key]) => key !== 'session')
    .map(([key, value]) => ({ key, value }));
  return JSON.stringify({
    app: 'sat-coach',
    version: 1,
    settings,
    attempts: state.attempts,
    reviews: [...state.reviews.values()],
    chats: [...state.chats.values()],
  });
}

const isDay = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const VALID = {
  settings: (s) => s.key in DEFAULTS && s.key !== 'session' && (s.key !== 'scores' || (Array.isArray(s.value) && s.value.every(isScore))),
  attempts: (a) => a.id && a.questionId && a.domain && a.skill && Number.isFinite(a.at) && typeof a.correct === 'boolean',
  reviews: (r) => r.id && r.question?.stem && Array.isArray(r.question.steps) && isDay(r.due) && Number.isInteger(r.step),
  chats: (c) => c.id && Array.isArray(c.messages) && c.messages.every((m) => typeof m.content === 'string'),
};

/** Checks a backup before anything is replaced. Throws with a message fit to show. */
export function readBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('That file isn’t a SAT Coach backup.');
  }
  if (data?.app !== 'sat-coach') throw new Error('That file isn’t a SAT Coach backup.');
  if (data.version !== 1) throw new Error('That backup was made by a newer version of SAT Coach. Reload the site and try again.');
  for (const [name, valid] of Object.entries(VALID)) {
    if (!Array.isArray(data[name]) || !data[name].every((row) => row && valid(row))) {
      throw new Error('That backup is damaged, so nothing was changed.');
    }
  }
  return data;
}

export async function restoreBackup(data) {
  await db.replaceAll(data);
  await loadState();
}
export async function eraseEverything() {
  await db.replaceAll({});
  await loadState();
}
