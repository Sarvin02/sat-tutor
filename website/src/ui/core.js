// The power core: SAT Coach's logo, and the picture of a study streak. It has seven cells around
// a lens, and one more cell lights up for each day in a row.
//
// It is drawn as a solid object lit from the upper left. Every part is a seven-sided ring cut
// into flat faces, and each face is colored by how directly it faces the light.
export const FULL_CHARGE = 7;

const INK = '#12080a';
const GOLD = ['#6b3a06', '#b8740f', '#f0ae2b', '#ffe7a0'];
const STEEL = ['#17161a', '#26242b', '#383640', '#5d5a68'];
const LIGHT = (-125 * Math.PI) / 180; // where the light comes from
const STEP = (2 * Math.PI) / FULL_CHARGE;

const n = (v) => Math.round(v * 10) / 10;
const at = (radius, angle) => `${n(200 + radius * Math.cos(angle))} ${n(200 + radius * Math.sin(angle))}`;
const shape = (...points) => `M${points.join('L')}Z`;

function mix(a, b, t) {
  const part = (hex, i) => parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);
  return `#${[0, 1, 2].map((i) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * t).toString(16).padStart(2, '0')).join('')}`;
}
/** A metal's color on a face that points towards `angle`. */
function lit(metal, angle) {
  const t = ((Math.cos(angle - LIGHT) + 1) / 2) * (metal.length - 1);
  const i = Math.min(Math.floor(t), metal.length - 2);
  return mix(metal[i], metal[i + 1], t - i);
}

// The middle of cell `i`, starting at the top. Cells light clockwise.
const middle = (i) => -Math.PI / 2 + i * STEP;

/** A sloped seven-sided ring. `inward` faces slope down to the middle, so their light is reversed. */
function ring(outer, inner, metal, inward = false) {
  return Array.from({ length: FULL_CHARGE }, (_, i) => {
    const a = middle(i) - STEP / 2;
    const b = middle(i) + STEP / 2;
    const color = lit(metal, middle(i) + (inward ? Math.PI : 0));
    return `<path fill="${color}" stroke="${color}" d="${shape(at(outer, a), at(outer, b), at(inner, b), at(inner, a))}"/>`;
  }).join('');
}
const outline = (radius, width) => `<path fill="none" stroke="${INK}" stroke-width="${width}" stroke-linejoin="round" d="${shape(...Array.from({ length: FULL_CHARGE }, (_, i) => at(radius, middle(i) + STEP / 2)))}"/>`;

/** One cell: a raised plate with four sloped edges, and a window that glows once it's lit. */
function cell(i, on, fine) {
  const m = middle(i);
  const box = (outer, inner, half) => [at(outer, m - half), at(outer, m + half * 0.98), at(inner, m + half * 0.86), at(inner, m - half * 0.86)];
  const [A, B, C, D] = box(152, 92, 0.37);
  const [a, b, c, d] = box(143, 101, 0.3);
  const metal = on ? GOLD : STEEL;
  const face = (color, ...points) => `<path fill="${color}" d="${shape(...points)}"/>`;
  const plate = face(lit(metal, m), A, B, b, a) + face(lit(metal, m + Math.PI / 2), B, C, c, b)
    + face(lit(metal, m + Math.PI), C, D, d, c) + face(lit(metal, m - Math.PI / 2), D, A, a, d) + face(metal[on ? 2 : 1], a, b, c, d);
  const slot = shape(...box(fine ? 134 : 139, fine ? 112 : 107, fine ? 0.2 : 0.23));
  return `<g class="cell${on ? ' on' : ''}" style="--day:${i + 1}">${plate}
    <path fill="${on ? '#f4fcff' : '#0d0c10'}" stroke="${on ? '#7fd4f5' : INK}" stroke-width="${fine ? 4 : 5}" stroke-linejoin="round" d="${slot}"/>
    <path fill="none" stroke="${INK}" stroke-width="${fine ? 5 : 8}" stroke-linejoin="round" d="${shape(A, B, C, D)}"/></g>`;
}

let drawn = 0; // each drawing needs its own name for its glow

/**
 * The drawing as SVG text.
 * @param charge how many of the seven cells are lit
 * @param fine false for a bolder drawing that stays clear at small sizes
 */
export function coreMarkup(charge = FULL_CHARGE, fine = true) {
  const id = `core${drawn++}`;
  const power = charge / FULL_CHARGE;
  // The large one sits on a gold plate, so its frame is dark. Small ones sit on the page.
  const frame = charge && !fine ? GOLD : STEEL;
  const cells = Array.from({ length: FULL_CHARGE }, (_, i) => cell(i, i < charge, fine)).join('');
  const spokes = Array.from({ length: FULL_CHARGE }, (_, i) => `M${at(30, middle(i) + STEP / 2)}L${at(56, middle(i) + STEP / 2)}`).join('');
  const lens = charge
    ? `<g class="lens"><path fill="${mix('#2f86ad', '#c9f1ff', power)}" d="${shape(...Array.from({ length: FULL_CHARGE }, (_, i) => at(58, middle(i) + STEP / 2)))}"/>
      ${fine ? `<path fill="none" stroke="#2c7ea6" stroke-width="5" d="${spokes}"/>` : ''}
      <path fill="#ffffff" stroke="#8edcf8" stroke-width="5" stroke-linejoin="round" d="${shape(...Array.from({ length: FULL_CHARGE }, (_, i) => at(fine ? 32 : 38, middle(i) + STEP / 2)))}"/></g>`
    : `<path fill="none" stroke="#4a4754" stroke-width="5" d="${spokes}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 2 388 388" class="core${charge ? '' : ' off'}" aria-hidden="true">
    <radialGradient id="${id}"><stop offset="0.3" stop-color="#d8f5ff"/><stop offset="0.6" stop-color="#63c8f0" stop-opacity="0.45"/><stop offset="1" stop-color="#63c8f0" stop-opacity="0"/></radialGradient>
    ${ring(190, 176, frame)}${ring(176, 160, frame, true)}
    <path fill="#0f0d11" d="${shape(...Array.from({ length: FULL_CHARGE }, (_, i) => at(160, middle(i) + STEP / 2)))}"/>
    ${outline(191, fine ? 6 : 10)}${outline(160, 5)}${cells}
    ${charge ? `<circle class="lens" cx="200" cy="200" r="${fine ? 130 : 95}" fill="url(#${id})" opacity="${n(0.35 + 0.55 * power)}"/>` : ''}
    ${ring(84, 72, charge ? GOLD : STEEL)}${ring(72, 58, charge ? GOLD : STEEL, true)}${outline(84, 5)}
    <path fill="#0d1216" d="${shape(...Array.from({ length: FULL_CHARGE }, (_, i) => at(58, middle(i) + STEP / 2)))}"/>${lens}${outline(58, 4)}</svg>`;
}

export function core(charge, fine) {
  const holder = document.createElement('template');
  holder.innerHTML = coreMarkup(charge, fine); // our own drawing, never text from a student or the model
  return holder.content.firstChild;
}
