// A line through the test scores the student has typed in.
import { h } from '../lib/dom.js';
import { formatDay, parseDay } from '../lib/dates.js';

const SVG = 'http://www.w3.org/2000/svg';
const W = 640;
const H = 220;
const PAD = { left: 44, right: 40, top: 26, bottom: 30 };
const VALUE = { total: (s) => s.math + s.rw, math: (s) => s.math, rw: (s) => s.rw };

const draw = (tag, attributes, text) => {
  const el = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
  if (text != null) el.textContent = text;
  return el;
};

/** @param scores oldest first  @param series 'total', 'math' or 'rw' */
export function scoreChart(scores, series) {
  const values = scores.map(VALUE[series]);
  const [floor, ceiling] = series === 'total' ? [400, 1600] : [200, 800];
  const step = Math.max(...values) - Math.min(...values) > 300 ? 200 : 100;
  let low = Math.max(floor, Math.floor((Math.min(...values) - 20) / step) * step);
  let high = Math.min(ceiling, Math.ceil((Math.max(...values) + 20) / step) * step);
  if (high - low < 2 * step) low = Math.max(floor, high - 2 * step);
  if (high - low < 2 * step) high = low + 2 * step;
  const times = scores.map((s) => parseDay(s.date).getTime());
  const span = times.at(-1) - times[0];
  const x = (t) => (span ? PAD.left + 8 + ((t - times[0]) / span) * (W - PAD.left - PAD.right - 8) : W / 2);
  const y = (v) => PAD.top + ((high - v) / (high - low)) * (H - PAD.top - PAD.bottom);
  const points = scores.map((s, i) => ({ s, v: values[i], x: x(times[i]), y: y(values[i]) }));

  const svg = draw('svg', { viewBox: `0 0 ${W} ${H}`, class: 'score-chart', role: 'img', 'aria-label': `Scores over time: ${points.map((p) => `${p.v} on ${formatDay(p.s.date)}`).join(', ')}` });
  for (let v = low; v <= high; v += step) {
    svg.append(draw('line', { x1: PAD.left, x2: W - 8, y1: y(v), y2: y(v), class: 'grid-line' }), draw('text', { x: PAD.left - 8, y: y(v) + 4, class: 'axis', 'text-anchor': 'end' }, v));
  }
  svg.append(draw('path', { class: 'score-line', d: points.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join('') }));
  for (const p of points) {
    const dot = draw('circle', { cx: p.x, cy: p.y, r: 5.5, class: `score-dot ${p.s.kind === 'Official SAT' ? 'official' : 'practice'}` });
    dot.append(draw('title', {}, `${p.s.kind}, ${formatDay(p.s.date)}: ${p.v}`));
    svg.append(dot);
  }
  const last = points.at(-1);
  svg.append(draw('text', { x: last.x, y: last.y - 13, class: 'score-label', 'text-anchor': 'middle' }, last.v));
  const ends = span ? [points[0], last] : [last];
  for (const p of ends) svg.append(draw('text', { x: p.x, y: H - 8, class: 'axis', 'text-anchor': 'middle' }, formatDay(p.s.date)));
  return h('div', svg, h('p.quiet.score-key', h('span.key-dot.official'), 'Official SAT', h('span.key-dot.practice'), 'Practice test'));
}
