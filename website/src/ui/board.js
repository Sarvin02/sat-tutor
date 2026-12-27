// A page made of modules the student can rearrange: drag them, or use the buttons, which also
// work from a keyboard. The arrangement is saved on this device after every change.
import { add, fill, h } from '../lib/dom.js';
import { COLUMNS, DEFAULTS, hiddenFrom, layoutFor } from '../lib/layout.js';
import { saveSetting, state } from '../lib/store.js';
import { icon } from './icons.js';
import { MODULES } from './modules.js';

const KNOWN = Object.keys(MODULES);

export function board(main, page, title) {
  let layout = layoutFor(page, state.settings.layouts, KNOWN);
  let arranging = false;
  let stopDrag;
  const columns = Object.fromEntries(COLUMNS.map((c) => [c, h(`div.column.column-${c}`)]));
  const grid = h('div.board', Object.values(columns));
  const toggle = h('button', { onclick: () => { arranging = !arranging; draw(); } });
  const news = h('p.sr-only', { role: 'status' });
  const tray = h('div.tray-slot');
  add(main, h('div.page-head', h('h1', title), toggle), tray, news, grid);

  const save = () => saveSetting('layouts', { ...state.settings.layouts, [page]: layout });
  const placeOf = (id) => COLUMNS.map((column) => ({ column, index: layout[column].indexOf(id) })).find((p) => p.index >= 0);

  /** Puts a module at a position, counted without the module itself. No column hides it. */
  function move(id, column, index) {
    const from = placeOf(id);
    if (from) layout[from.column].splice(from.index, 1);
    if (column) layout[column].splice(index, 0, id);
    save();
    draw();
  }

  function draw() {
    stopDrag?.();
    toggle.textContent = arranging ? 'Done' : 'Arrange';
    toggle.className = arranging ? 'primary' : '';
    grid.classList.toggle('arranging', arranging);
    for (const column of COLUMNS) fill(columns[column], layout[column].map((id) => moduleView(id)));
    // With one column empty, the other takes the whole width, except while arranging.
    grid.classList.toggle('single', !arranging && COLUMNS.some((c) => !columns[c].children.length));
    drawTray();
  }

  function drawTray() {
    if (!arranging) return tray.replaceChildren();
    const hidden = hiddenFrom(layout, KNOWN);
    fill(tray, h('div.tray',
      h('p', 'Drag a module by its bar, or use its buttons. Changes save by themselves.'),
      hidden.length > 0 && h('div.tray-row', h('strong', 'Add'), hidden.map((id) => h('button.chip', {
        onclick: () => {
          move(id, 'main', 0);
          news.textContent = `${MODULES[id].name} added at the top.`;
          grid.querySelector(`[data-module="${id}"] .module-bar button`).focus();
        },
      }, `+ ${MODULES[id].name}`))),
      h('div', h('button.quiet-button', { onclick: () => { layout = structuredClone(DEFAULTS[page]); save(); draw(); news.textContent = 'Back to the original layout.'; } }, 'Reset this page'))));
  }

  function moduleView(id) {
    const { name, draw: contents, bare } = MODULES[id];
    const body = contents();
    if (!arranging) return body && h('section.module', { class: bare ? 'bare' : null, 'data-module': id, 'aria-label': name }, body);
    const el = h('section.module', { class: bare ? 'bare' : null, 'data-module': id, 'aria-label': name });
    const { column, index } = placeOf(id);
    const other = COLUMNS.find((c) => c !== column);
    const button = (action, label, off, run) => h('button', {
      'data-action': action, 'aria-label': `${label}: ${name}`, title: label, disabled: off,
      onclick: () => {
        run();
        news.textContent = `${name}: ${label.toLowerCase()}, done.`;
        const again = grid.querySelector(`[data-module="${id}"]`);
        (again?.querySelector(`[data-action="${action}"]:enabled`) ?? again?.querySelector('.module-bar button:enabled') ?? toggle).focus();
      },
    }, icon(action));
    const bar = h('div.module-bar', icon('grip'), h('strong', name), h('div.module-tools',
      button('up', 'Move up', index === 0, () => move(id, column, index - 1)),
      button('down', 'Move down', index === layout[column].length - 1, () => move(id, column, index + 1)),
      button('across', 'Move to the other column', false, () => move(id, other, Math.min(index, layout[other].length))),
      button('hide', 'Hide', false, () => move(id))));
    bar.addEventListener('pointerdown', (e) => {
      if (e.button === 0 && !e.target.closest('button')) startDrag(e, id, el);
    });
    // `inert` keeps a tap meant for arranging from starting a practice set.
    el.append(bar, h('div.module-body', { inert: true }, body ?? h('p.quiet', 'Nothing to show here yet. It appears once you’ve answered some questions.')));
    // The bar already says the name, so don't show the same title twice.
    const heading = el.querySelector('.module-body > h2');
    if (heading?.textContent === name) heading.remove();
    return el;
  }

  function startDrag(down, id, el) {
    down.preventDefault();
    const line = h('div.drop-line');
    let spot = null;
    let point = down;
    let frame;
    const start = el.getBoundingClientRect();
    const grab = { x: down.clientX - start.left, y: down.clientY - start.top };
    const shift = { x: 0, y: 0 };
    el.classList.add('dragging');

    const track = () => {
      // Scroll when held near the top or bottom of the window.
      const edge = 70;
      const pull = point.clientY < edge ? point.clientY - edge : Math.max(0, point.clientY - (innerHeight - edge));
      if (pull) scrollBy(0, pull / 5);
      const distance = (c) => {
        const box = columns[c].getBoundingClientRect();
        return Math.hypot(Math.max(box.left - point.clientX, 0, point.clientX - box.right), Math.max(box.top - point.clientY, 0, point.clientY - box.bottom));
      };
      const column = COLUMNS.reduce((a, b) => (distance(b) < distance(a) ? b : a));
      const others = [...columns[column].querySelectorAll('.module')].filter((m) => m !== el);
      const found = others.findIndex((m) => {
        const box = m.getBoundingClientRect();
        return point.clientY < box.top + box.height / 2;
      });
      spot = { column, index: found < 0 ? others.length : found };
      if (found < 0) columns[column].append(line);
      else others[found].before(line);
      // Measure last: scrolling and the drop line both move the module.
      const box = el.getBoundingClientRect();
      shift.x += point.clientX - grab.x - box.left;
      shift.y += point.clientY - grab.y - box.top;
      el.style.transform = `translate(${shift.x}px, ${shift.y}px)`;
      frame = requestAnimationFrame(track);
    };
    const onMove = (e) => { point = e; };
    const finish = (drop) => {
      stopDrag = null;
      cancelAnimationFrame(frame);
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', onCancel);
      document.removeEventListener('keydown', onKey);
      line.remove();
      el.classList.remove('dragging');
      el.style.transform = '';
      if (drop && spot) {
        move(id, spot.column, spot.index);
        news.textContent = `${MODULES[id].name} moved.`;
      }
    };
    const onUp = () => finish(true);
    const onCancel = () => finish(false);
    const onKey = (e) => e.key === 'Escape' && finish(false);
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onCancel);
    document.addEventListener('keydown', onKey);
    stopDrag = onCancel;
    frame = requestAnimationFrame(track);
  }

  draw();
  return () => stopDrag?.();
}
