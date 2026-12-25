// Decides when a missed question comes back. Each correct retry pushes it further out
// (1, 3, 7, then 14 days); a miss sends it back to the start. Spacing retries out like this
// is a well-tested way to make something stick.
import { addDays } from './dates.js';

export const GAPS = [1, 3, 7, 14];
export const REASONS = ['Didn’t know how', 'Careless mistake', 'Misread it', 'Ran out of time', 'Guessed'];

/** Returns the review entry after an answer, or null when there is nothing to review. */
export function nextReview(entry, { question, response, correct, today }) {
  if (!correct) {
    return {
      id: question.id,
      question, // a full copy, so it survives the question bank being rebuilt
      response,
      reason: entry?.reason ?? null,
      misses: (entry?.misses ?? 0) + 1,
      step: 0,
      due: addDays(today, GAPS[0]),
      missedOn: today,
    };
  }
  if (!entry) return null;
  // Practicing early is fine, but only a retry on or after the due date counts as remembering.
  if (entry.due > today) return entry;
  const step = entry.step + 1;
  return step >= GAPS.length ? null : { ...entry, step, due: addDays(today, GAPS[step]) };
}

export const dueReviews = (reviews, today) =>
  reviews.filter((r) => r.due <= today).sort((a, b) => a.due.localeCompare(b.due));
