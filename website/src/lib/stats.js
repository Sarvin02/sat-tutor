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

/** The longest run of days in a row, ever. */
export function bestStreak(attempts) {
  const days = [...new Set(attempts.map((a) => dayKey(a.at)))].sort();
  let best = 0;
  let run = 0;
  days.forEach((day, i) => {
    run = i && addDays(days[i - 1], 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
}

export const percentRight = (attempts) => Math.round((100 * attempts.filter((a) => a.correct).length) / attempts.length);
/** Seconds per question. */
export const averageTime = (attempts) => Math.round(attempts.reduce((t, a) => t + (a.ms ?? 0), 0) / attempts.length / 1000);

/**
 * How much of the last `size` questions were right, counting ones not answered yet as not
 * right. So mastery grows with practice, and two lucky answers don't look like 100%.
 */
export function mastery(attempts, size = WINDOW) {
  const right = attempts.slice(-size).filter((a) => a.correct).length;
  return { right, size, percent: Math.round((100 * right) / size) };
}

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
