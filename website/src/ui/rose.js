// The rose: SAT Coach's logo, and the picture of a study streak. It has seven parts, a bud, a
// ring of inner petals and five outer petals, and opens one part for each day in a row.
//
// Each petal is a list of points joined by a smooth curve. Its light and shadow come from
// shifted copies of shapes, cut off at the petal's edge, the way an ink drawing is colored in.
export const FULL_BLOOM = 7;

const INK = '#12060a';
const RED = { light: '#ff8b8d', bright: '#e0243c', mid: '#bd0f2b', deep: '#74081c' };

const n = (v) => Math.round(v * 10) / 10;

/** A smooth closed curve through the points. A point marked `1` is a sharp corner. */
function curve(points) {
  const at = (i) => points[(i + points.length) % points.length];
  const handle = (i, way) => {
    const [x, y, corner] = at(i);
    if (corner) return [x, y];
    const [ax, ay] = at(i - 1);
    const [bx, by] = at(i + 1);
    return [x + (way * (bx - ax)) / 6, y + (way * (by - ay)) / 6];
  };
  let d = `M${n(points[0][0])} ${n(points[0][1])}`;
  for (let i = 0; i < points.length; i++) d += `C${[...handle(i, 1), ...handle(i + 1, -1), ...at(i + 1).slice(0, 2)].map(n).join(' ')}`;
  return `${d}Z`;
}

// Back to front. `day` is when the part opens, `rim` moves the lit edge, `shade` the shadow.
const PETALS = [
  { day: 5, rim: [4, 13], shade: [[118, 190], [128, 132], [168, 98], [216, 88], [262, 104], [292, 150], [300, 200]],
    points: [[200, 190, 1], [126, 150], [118, 98], [150, 58], [190, 52], [222, 40], [268, 54], [298, 92], [296, 146]] },
  { day: 6, rim: [-13, 6], shade: [[230, 90], [290, 116], [312, 170], [304, 226], [270, 262], [200, 250]],
    points: [[200, 200, 1], [262, 104], [304, 92], [346, 112], [356, 150], [368, 190], [350, 238], [308, 264], [262, 250]] },
  { day: 4, rim: [12, 5], shade: [[170, 100], [112, 136], [94, 186], [106, 240], [150, 278], [210, 250]],
    points: [[200, 200, 1], [150, 112], [104, 104], [62, 128], [50, 172], [36, 210], [52, 256], [98, 282], [150, 268]] },
  { day: 7, rim: [-5, -13], shade: [[330, 200], [318, 256], [276, 292], [226, 300], [190, 270], [220, 200]],
    points: [[210, 210, 1], [322, 216], [348, 252], [338, 298], [300, 326], [262, 346], [214, 334], [190, 296]] },
  { day: 3, rim: [7, -13], shade: [[80, 200], [92, 254], [130, 292], [184, 306], [236, 290], [220, 200]],
    points: [[200, 210, 1], [84, 222], [62, 262], [76, 308], [118, 330], [152, 352], [204, 342], [238, 298]] },
  // The ring of inner petals.
  { day: 2, rim: [2, 11], shade: [[140, 180], [146, 132], [182, 108], [226, 110], [256, 138], [262, 180]],
    points: [[200, 210, 1], [124, 184], [122, 130], [156, 92], [204, 80], [252, 92], [284, 132], [276, 186]] },
  { day: 2, rim: [-12, -3], shade: [[262, 120], [270, 170], [250, 214], [204, 244], [204, 180]],
    points: [[254, 112, 1], [292, 132], [312, 176], [298, 228], [252, 264], [196, 270, 1], [240, 228], [262, 176]] },
  { day: 2, rim: [12, -2], shade: [[146, 118], [136, 168], [156, 216], [206, 252], [204, 180]],
    points: [[148, 104, 1], [110, 130], [92, 176], [106, 230], [150, 268], [218, 274, 1], [164, 226], [142, 170]] },
  { day: 2, rim: [1, 12], shade: [[96, 236], [150, 262], [206, 268], [262, 250], [306, 210], [300, 290], [110, 300]],
    points: [[100, 206, 1], [146, 240], [204, 246], [262, 226], [308, 184, 1], [306, 234], [266, 278], [204, 296], [142, 280], [108, 246]] },
  // The bud.
  { day: 1, rim: [2, 9], shade: [[168, 190], [168, 150], [194, 128], [226, 136], [242, 190]],
    points: [[202, 226, 1], [152, 176], [152, 130], [184, 104], [224, 106], [252, 136], [248, 182]] },
  { day: 1, rim: [-8, -1], shade: [[232, 130], [232, 176], [204, 214], [200, 160]],
    points: [[236, 122, 1], [260, 146], [256, 188], [230, 222], [196, 240, 1], [214, 206], [234, 168]] },
  { day: 1, rim: [9, 0], shade: [[168, 130], [170, 178], [204, 222], [206, 160]],
    points: [[166, 118, 1], [146, 146], [148, 190], [174, 224], [216, 244, 1], [190, 206], [168, 164]] },
  // The heart: three folds wrapped around each other.
  { day: 1, rim: [3, 7], shade: [[176, 172], [178, 140], [204, 128], [232, 144], [230, 176]],
    points: [[170, 176, 1], [166, 142], [184, 118], [212, 113], [236, 128], [240, 158], [230, 182, 1]] },
  { day: 1, rim: [-7, 2], shade: [[222, 138], [220, 160], [204, 176], [198, 150]],
    points: [[190, 124, 1], [216, 122], [232, 142], [226, 168], [200, 184, 1], [212, 160], [208, 138]] },
  { day: 1, rim: [6, 2], shade: [[190, 140], [190, 160], [214, 178], [214, 150]],
    points: [[192, 126, 1], [174, 140], [174, 164], [190, 180], [218, 182, 1], [200, 166], [194, 146]] },
  { day: 1, rim: [1, 7], shade: [[172, 180], [200, 190], [232, 172], [232, 220], [176, 220]],
    points: [[166, 156, 1], [184, 176], [206, 180], [238, 160, 1], [234, 192], [206, 212], [178, 196]] },
];
// Leaves: where the stem end is, which way it points (degrees), and its length.
const LEAVES = [[104, 96, 222, 92], [70, 120, 188, 84], [318, 92, -42, 96], [352, 206, 8, 84], [90, 306, 146, 92], [156, 342, 104, 84], [292, 326, 48, 100]];

/** One leaf pointing right from (0, 0): a toothed edge, a darker half, and veins. */
function leaf([x, y, turn, length]) {
  const width = length * 0.3;
  const side = (sign) => {
    const teeth = 7;
    let d = '';
    for (let i = 1; i <= teeth; i++) {
      const edge = (t) => sign * width * Math.sin(Math.PI * t ** 0.8) ** 0.85;
      const t = i / teeth;
      const back = Math.max(0, t - 0.025);
      if (i < teeth) d += `Q${n(length * (t - 0.09))} ${n(edge(t - 0.05) * 1.08)} ${n(length * t)} ${n(edge(t) * 1.1)}L${n(length * back)} ${n(edge(t) * 0.94)}`;
      else d += `Q${n(length * 0.93)} ${n(edge(0.95) * 0.9)} ${length} 0`;
    }
    return d;
  };
  const veins = [0.24, 0.42, 0.6].map((t) => [-1, 1].map((s) => `M${n(length * t)} 0Q${n(length * (t + 0.09))} ${n(s * width * 0.4)} ${n(length * (t + 0.17))} ${n(s * width * 0.68)}`).join('')).join('');
  return `<g transform="translate(${x} ${y}) rotate(${turn})" stroke="${INK}" stroke-linejoin="round" stroke-linecap="round">
    <path fill="#3c6b4c" stroke-width="6" d="M0 0${side(-1)}L0 0${side(1)}L0 0Z"/><path fill="#25472f" stroke="none" d="M0 0${side(1)}Z"/>
    <path fill="none" stroke-width="4.5" d="M-14 0H${length - 6}"/><path fill="none" stroke-width="2.6" d="${veins}"/></g>`;
}

let drawn = 0; // each drawing needs its own names for its clipping shapes

/**
 * The drawing as SVG text.
 * @param open how many of the seven parts are open
 * @param leaves false for the flower alone, which stays clear at small sizes
 */
export function roseMarkup(open = FULL_BLOOM, leaves = true) {
  const id = `rose${drawn++}`;
  const petals = PETALS.map(({ day, rim, shade, points }, i) => {
    const d = curve(points);
    if (day > open) return `<path class="closed" d="${d}"/>`;
    return `<g class="petal" style="--day:${day}"><clipPath id="${id}-${i}"><path d="${d}"/></clipPath>
      <g clip-path="url(#${id}-${i})"><path fill="${RED.light}" d="${d}"/><path fill="${RED.bright}" transform="translate(${rim.map((v) => n(v * 0.8)).join(' ')})" d="${d}"/>
      <path fill="${RED.mid}" transform="translate(${rim.map((v) => n(v * 2)).join(' ')})" d="${d}"/><path fill="${RED.deep}" d="${curve(shade)}"/></g>
      <path fill="none" stroke="${INK}" stroke-width="6.5" stroke-linejoin="round" d="${d}"/></g>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${leaves ? '-24 -12 464 464' : '22 14 362 362'}" class="rose" aria-hidden="true">${leaves ? `<g class="leaves">${LEAVES.map(leaf).join('')}</g>` : ''}${petals.join('')}</svg>`;
}

export function rose(open, leaves) {
  const holder = document.createElement('template');
  holder.innerHTML = roseMarkup(open, leaves); // our own drawing, never text from a student or the model
  return holder.content.firstChild;
}
