// Turns question text and tutor replies into page elements: math, tables, lists, bold.
// It builds elements directly and never inserts raw HTML from the text, so nothing a model
// writes can run as code.
import katex from 'katex';
import { h } from './dom.js';

function math(source, displayMode) {
  const el = h(displayMode ? 'div.math-block' : 'span');
  katex.render(source, el, { displayMode, throwOnError: false, trust: false });
  return el;
}

// Order matters: math first, so "*" or "_" inside a formula isn't read as formatting.
// A "$" that hugs its contents is math, so "$5 and $6" stays as prices. The tutor also writes
// "$ x $" with spaces inside; those are looked at more closely by isSpacedMath.
const INLINE = new RegExp(
  [
    String.raw`\\\[([\s\S]+?)\\\]`,
    String.raw`\$\$([\s\S]+?)\$\$`,
    String.raw`\\\(([\s\S]+?)\\\)`,
    String.raw`(?<!\\)\$(?!\s)((?:\\.|[^$\\\n])+?)(?<!\s)\$(?!\d)`,
    String.raw`\*\*([^\n]+?)\*\*`,
    String.raw`\*(?![\s*])([^*\n]+?)(?<!\s)\*`,
    '`([^`\\n]+)`',
    String.raw`(_{4,})`,
    String.raw`(?<!\\)\$((?:\\.|[^$\\\n])+)\$(?!\s*\d)`,
  ].join('|'),
  'g',
);
const unescape = (s) => s.replace(/\\([$%*_#])/g, '$1');

/** Decides whether text between dollar signs, with a space just inside, is a formula or prices. */
function isSpacedMath(source) {
  const symbols = /[=^_<>\\]/.test(source);
  const words = /[a-z]{3,}/i.test(source.replace(/\\(?:text|mathrm|operatorname)\{[^}]*\}|\\[a-z]+/gi, ' '));
  const bothSides = /^\s.*\S.*\s$/.test(source);
  return bothSides ? symbols || !words : symbols && !words;
}

/** Finds each piece of formatting. Exported for the tests. */
export function* pieces(text) {
  const pattern = new RegExp(INLINE);
  let m;
  while ((m = pattern.exec(text))) {
    const spaced = m[9];
    if (spaced !== undefined && !isSpacedMath(spaced)) pattern.lastIndex = m.index + 1; // just a dollar sign
    else yield m;
  }
}

export function inline(text) {
  const out = [];
  let last = 0;
  for (const m of pieces(text)) {
    if (m.index > last) out.push(unescape(text.slice(last, m.index)));
    last = m.index + m[0].length;
    const [, block1, block2, math1, math2, bold, italic, code, blank, spaced] = m;
    if (block1 ?? block2) out.push(math(block1 ?? block2, true));
    else if (math1 ?? math2 ?? spaced) out.push(math((math1 ?? math2 ?? spaced).trim(), false));
    else if (bold) out.push(h('strong', inline(bold)));
    else if (italic) out.push(h('em', inline(italic)));
    else if (code) out.push(h('code', code));
    else if (blank) out.push(h('span.blank', { role: 'img', 'aria-label': 'blank' }));
  }
  if (last < text.length) out.push(unescape(text.slice(last)));
  return out;
}

const cells = (line) => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim());
const isTable = (lines, i) => lines[i].trim().startsWith('|') && /^\s*\|[\s:|-]+\|?\s*$/.test(lines[i + 1] ?? '');
const BULLET = /^\s*[-*•]\s+/;
const NUMBER = /^\s*(\d+)[.)]\s+/;

export function rich(text) {
  const root = h('div.rich');
  const lines = text.replace(/\r/g, '').split('\n');
  let paragraph = [];
  const flush = () => {
    if (!paragraph.length) return;
    const parts = paragraph.flatMap((line, i) => (i ? [h('br'), ...inline(line)] : inline(line)));
    root.append(h('p', parts));
    paragraph = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const opener = line.trim().match(/^(\$\$|\\\[)/)?.[1];
    if (opener) {
      // Display math may run over several lines; gather it before looking for anything else.
      const closer = opener === '$$' ? '$$' : '\\]';
      let whole = line.trim();
      while (!(whole.length > 2 && whole.includes(closer, 2)) && i + 1 < lines.length) whole += `\n${lines[++i]}`;
      flush();
      const end = whole.indexOf(closer, 2);
      root.append(math(whole.slice(2, end < 0 ? undefined : end), true));
      const rest = end < 0 ? '' : whole.slice(end + 2).trim();
      if (rest) paragraph.push(rest);
    } else if (line.trim().startsWith('```')) {
      flush();
      const code = [];
      while (++i < lines.length && !lines[i].trim().startsWith('```')) code.push(lines[i]);
      root.append(h('pre', h('code', code.join('\n'))));
    } else if (isTable(lines, i)) {
      flush();
      const head = cells(line);
      const rows = [];
      i++;
      while (i + 1 < lines.length && lines[i + 1].trim().startsWith('|')) rows.push(cells(lines[++i]));
      root.append(
        h('div.table-wrap', h('table',
          h('thead', h('tr', head.map((c) => h('th', { scope: 'col' }, inline(c))))),
          h('tbody', rows.map((r) => h('tr', r.map((c, k) => h(k ? 'td' : 'th', k ? {} : { scope: 'row' }, inline(c)))))),
        )),
      );
    } else if (BULLET.test(line) || NUMBER.test(line)) {
      flush();
      const kind = BULLET.test(line) ? BULLET : NUMBER;
      const list = h(kind === BULLET ? 'ul' : 'ol', kind === NUMBER ? { start: Number(line.match(NUMBER)[1]) } : {});
      list.append(h('li', inline(line.replace(kind, ''))));
      while (i + 1 < lines.length && kind.test(lines[i + 1])) list.append(h('li', inline(lines[++i].replace(kind, ''))));
      root.append(list);
    } else if (/^#{1,6}\s/.test(line)) {
      flush();
      root.append(h('h4', inline(line.replace(/^#+\s*/, ''))));
    } else if (/^\s*([-*_])\1{2,}\s*$/.test(line) && !/_{4,}/.test(line)) {
      flush();
      root.append(h('hr'));
    } else if (!line.trim()) flush();
    else paragraph.push(line);
  }
  flush();
  return root;
}
