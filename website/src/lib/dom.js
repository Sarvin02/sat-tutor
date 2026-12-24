// A tiny helper for building page elements: h('button.primary', { onclick }, 'Save').
export function h(tag, ...args) {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  if (args[0] && typeof args[0] === 'object' && !Array.isArray(args[0]) && !(args[0] instanceof Node)) {
    for (const [key, value] of Object.entries(args.shift())) {
      if (value == null || value === false) continue;
      if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
      else if (key === 'class') el.className += ` ${value}`;
      else if (key in el && typeof value !== 'string') el[key] = value;
      else el.setAttribute(key, value);
    }
  }
  add(el, args);
  return el;
}

/** Appends children, skipping empty ones, so `condition && h(...)` works. */
export function add(parent, ...children) {
  parent.append(...children.flat(Infinity).filter((c) => c != null && c !== false));
}

/** Like add, but replaces what was there. */
export function fill(parent, ...children) {
  parent.replaceChildren();
  add(parent, ...children);
}

export function download(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  h('a', { href: url, download: filename }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
