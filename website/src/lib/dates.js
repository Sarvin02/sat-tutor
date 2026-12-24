// Days are counted in the student's own time zone, as "2027-03-14".
export function dayKey(time = Date.now()) {
  const d = new Date(time);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function parseDay(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function addDays(key, n) {
  const d = parseDay(key);
  d.setDate(d.getDate() + n);
  return dayKey(d.getTime());
}
export function daysBetween(from, to) {
  return Math.round((parseDay(to) - parseDay(from)) / 86_400_000);
}
export function formatDay(key, options = { month: 'short', day: 'numeric' }) {
  return parseDay(key).toLocaleDateString(undefined, options);
}
