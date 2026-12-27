// Test scores the student types in. SAT Coach never estimates one (see the Progress page).
export const KINDS = ['Official SAT', 'Practice test'];
const isSection = (n) => Number.isInteger(n) && n >= 200 && n <= 800 && n % 10 === 0;

export const isScore = (s) => Boolean(s) && KINDS.includes(s.kind) && /^\d{4}-\d{2}-\d{2}$/.test(s.date) && isSection(s.math) && isSection(s.rw);
export const byDate = (scores) => [...scores].sort((a, b) => a.date.localeCompare(b.date));
