// Levels: a running total of points for the work done. Worked out from the saved answers, so
// there is nothing extra to store. A miss still earns a little, because trying is the point.
const RIGHT = { easy: 10, medium: 15, hard: 20 };
const MISSED = 5;

export const pointsFor = (attempt) => (attempt.correct ? RIGHT[attempt.difficulty] ?? RIGHT.medium : MISSED);

/** Level 1 takes 100 points, and each level after that takes 50 more than the last. */
export function levelFor(attempts) {
  let points = attempts.reduce((sum, a) => sum + pointsFor(a), 0);
  let level = 1;
  let needed = 100;
  while (points >= needed) {
    points -= needed;
    needed += 50;
    level++;
  }
  return { level, points, needed };
}
