// The rose: SAT Coach's logo, and the picture of a study streak. It has a bud and six petals,
// one part for each day of a week, so it opens as the streak grows.
const SVG = 'http://www.w3.org/2000/svg';
export const FULL_BLOOM = 7;

function shape(tag, attributes) {
  const el = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
  return el;
}

// A petal pointing up from (50, 48): wide shoulders and a slightly pointed lip.
const petal = (w, h) => `M50 54C${50 - w} 52 ${50 - w * 1.15} ${48 - h * 0.72} ${50 - w * 0.42} ${48 - h * 0.97}Q50 ${48 - h * 1.12} ${50 + w * 0.42} ${48 - h * 0.97}C${50 + w * 1.15} ${48 - h * 0.72} ${50 + w} 52 50 54Z`;
const OUTER = petal(37, 38);
const INNER = petal(25, 26);
// Outside first, so each ring sits on top of the one before. `day` is when that petal opens.
const PETALS = [
  { path: OUTER, turn: 180, day: 5, tone: 1 }, { path: OUTER, turn: 300, day: 6, tone: 2 }, { path: OUTER, turn: 60, day: 7, tone: 1 },
  { path: INNER, turn: 0, day: 2, tone: 3 }, { path: INNER, turn: 120, day: 3, tone: 2 }, { path: INNER, turn: 240, day: 4, tone: 3 },
];

/** @param open how many of the seven parts are open */
export function rose(open = FULL_BLOOM) {
  const svg = shape('svg', { viewBox: '0 0 100 100', class: 'rose', 'aria-hidden': 'true' });
  svg.append(
    shape('path', { class: 'leaf', d: 'M34 74C20 74 10 82 4 95C20 97 34 91 42 80Z' }),
    shape('path', { class: 'leaf', d: 'M66 74C80 74 90 82 96 95C80 97 66 91 58 80Z' }),
  );
  for (const { path, turn, day, tone } of PETALS) {
    svg.append(shape('path', { d: path, transform: `rotate(${turn} 50 48)`, class: day <= open ? `petal tone-${tone}` : 'petal closed', style: `--day:${day}` }));
  }
  svg.append(
    shape('circle', { cx: 50, cy: 48, r: 13, class: open >= 1 ? 'petal tone-4' : 'petal closed', style: '--day:1' }),
    shape('path', { class: open >= 1 ? 'swirl' : 'swirl closed', d: 'M41 50C40 40 52 36 57 43C61 50 53 56 48 53C44 50 48 45 51 47' }),
  );
  return svg;
}
