// Which modules a page shows and in what order. A page has a wide and a narrow column, and a very
// wide window has room for a second wide one. The two arrangements are saved separately.
export const TWO = ['main', 'side'];
export const THREE = ['main', 'extra', 'side'];

// 'rose' is the power core. It keeps its old name because students' saved layouts use it.
// These need room, so they can only go in a wide column. The rest fit in any.
const WIDE = ['rose', 'activity', 'mastery', 'scores', 'howto'];
export const columnsFor = (id, columns = TWO) => columns.filter((c) => c !== 'side' || !WIDE.includes(id));

// Added after people had started saving layouts.
const NEWER = ['coach'];

export const DEFAULTS = {
  today: { main: ['rose', 'streak', 'plan', 'howto'], side: ['coach', 'test', 'focus', 'level'] },
  progress: { main: ['activity', 'mastery', 'scores'], side: ['level', 'numbers', 'streak', 'focus', 'reasons'] },
};

/** The name a page's arrangement is saved under. */
export const layoutKey = (page, columns = TWO) => (columns.length === 3 ? `${page}-wide` : page);

/**
 * A saved layout, or the default if there is none. Anything unknown or repeated is left out, and
 * a wide module found in the narrow column goes to the same height in the wide one. Until a
 * student arranges three columns, they are made from the two by dealing out the wide one. A module
 * made after the layout was saved (it isn't in `has`) goes to the top of its original column.
 */
export function layoutFor(page, saved, known, columns = TWO) {
  const own = saved?.[layoutKey(page, columns)];
  if (!columns.every((c) => Array.isArray(own?.[c]))) {
    if (columns.length === 2) return structuredClone(DEFAULTS[page]);
    const { main, side } = layoutFor(page, saved, known);
    // Laptops leave this one out of Today to keep the page short. Here there is room.
    if (!saved?.[page] && known.includes('numbers') && !side.includes('numbers')) side.push('numbers');
    return { main: main.filter((_, i) => i % 2 === 0), extra: main.filter((_, i) => i % 2 === 1), side };
  }
  const seen = new Set();
  const layout = Object.fromEntries(columns.map((c) => [c, own[c].filter((id) => known.includes(id) && !seen.has(id) && seen.add(id))]));
  for (const id of NEWER) {
    const column = TWO.find((c) => DEFAULTS[page][c].includes(id));
    if (column && known.includes(id) && !own.has?.includes(id) && !seen.has(id)) layout[column].unshift(id);
  }
  layout.side.forEach((id, i) => { if (!columnsFor(id, columns).includes('side')) layout.main.splice(i, 0, id); });
  layout.side = layout.side.filter((id) => !layout.main.includes(id));
  return layout;
}

export const hiddenFrom = (layout, known) => known.filter((id) => !Object.values(layout).some((ids) => ids.includes(id)));
