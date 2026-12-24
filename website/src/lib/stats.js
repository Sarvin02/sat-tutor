// Turns the list of past answers into numbers for the screen.
import { addDays, dayKey } from './dates.js';

// Accuracy uses the most recent answers, so old mistakes stop counting once you improve.
export const WINDOW = 20;

export function accuracy(attempts) {
  const recent = attempts.slice(-WINDOW);
  if (!recent.length) return null;
  return Math.round((100 * recent.filter((a) => a.correct).length) / recent.length);
}

export function groupBy(items, key) {
  const groups = new Map();
  for (const item of items) {
    const k = typeof key === 'function' ? key(item) : item[key];
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(item);
  }
  return groups;
}

export const answeredOn = (attempts, day) => attempts.filter((a) => dayKey(a.at) === day);

/** Days in a row with at least one answer. Today only adds to it, never breaks it. */
export function streak(attempts, today) {
  const days = new Set(attempts.map((a) => dayKey(a.at)));
  let day = days.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (days.has(day)) {
    count++;
    day = addDays(day, -1);
  }
  return count;
}
