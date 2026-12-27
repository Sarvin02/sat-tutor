// Which modules a page shows and in what order. Each page has a wide and a narrow column, and
// a student can move any module to either one.
export const COLUMNS = ['main', 'side'];

export const DEFAULTS = {
  today: { main: ['rose', 'streak', 'plan', 'howto'], side: ['test', 'focus', 'level', 'numbers'] },
  progress: { main: ['activity', 'mastery', 'scores'], side: ['level', 'numbers', 'reasons'] },
};

/** A saved layout with anything unknown or repeated left out, or the default if there is none. */
export function layoutFor(page, saved, known) {
  const own = saved?.[page];
  if (!COLUMNS.every((c) => Array.isArray(own?.[c]))) return structuredClone(DEFAULTS[page]);
  const seen = new Set();
  const clean = (ids) => ids.filter((id) => known.includes(id) && !seen.has(id) && seen.add(id));
  return { main: clean(own.main), side: clean(own.side) };
}

export const hiddenFrom = (layout, known) => known.filter((id) => !COLUMNS.some((c) => layout[c].includes(id)));
