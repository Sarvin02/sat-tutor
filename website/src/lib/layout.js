// Which modules a page shows and in what order. Each page has a wide and a narrow column.
export const COLUMNS = ['main', 'side'];

// These need room, so they can only go in the wide column. The rest fit in either one.
const WIDE = ['rose', 'activity', 'mastery', 'scores', 'howto'];
export const columnsFor = (id) => (WIDE.includes(id) ? ['main'] : COLUMNS);

export const DEFAULTS = {
  today: { main: ['rose', 'streak', 'plan', 'howto'], side: ['test', 'focus', 'level', 'numbers'] },
  progress: { main: ['activity', 'mastery', 'scores'], side: ['level', 'numbers', 'streak', 'focus', 'reasons'] },
};

/**
 * A saved layout, or the default if there is none. Anything unknown or repeated is left out, and
 * a wide module found in the narrow column goes to the same height in the wide one.
 */
export function layoutFor(page, saved, known) {
  const own = saved?.[page];
  if (!COLUMNS.every((c) => Array.isArray(own?.[c]))) return structuredClone(DEFAULTS[page]);
  const seen = new Set();
  const clean = (ids) => ids.filter((id) => known.includes(id) && !seen.has(id) && seen.add(id));
  const main = clean(own.main);
  const side = clean(own.side);
  side.forEach((id, i) => { if (!columnsFor(id).includes('side')) main.splice(i, 0, id); });
  return { main, side: side.filter((id) => !main.includes(id)) };
}

export const hiddenFrom = (layout, known) => known.filter((id) => !COLUMNS.some((c) => layout[c].includes(id)));
