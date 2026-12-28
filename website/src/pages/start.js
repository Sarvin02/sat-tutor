// Starts a practice set and opens it.
import { DOMAINS } from '../lib/domains.js';
import { pickCheckup, pickQuestions } from '../lib/pick.js';
import { saveSetting, state } from '../lib/store.js';

export const availableDomains = () => new Set(state.bank.map((q) => q.domain));

async function open({ kind, title, questions, checkup = false }) {
  if (!questions.length) return;
  await saveSetting('session', { kind, title, questions, checkup, answers: questions.map(() => null), index: 0 });
  if (location.hash === '#/session') dispatchEvent(new Event('sat:refresh'));
  else location.hash = '#/session';
}

export function startPractice({ title, filter, count = 10, difficulty = 'auto' }) {
  return open({ kind: 'practice', title, questions: pickQuestions(state.bank, { filter, count, difficulty, attempts: state.attempts }) });
}
export function startCheckup() {
  const available = availableDomains();
  const domains = DOMAINS.map((d) => d.name).filter((d) => available.has(d));
  return open({ kind: 'practice', title: 'Quick check', checkup: true, questions: pickCheckup(state.bank, domains) });
}
export function startReview(entries) {
  return open({ kind: 'review', title: 'Review', questions: entries.map((r) => r.question) });
}
