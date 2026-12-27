// Small line icons for the menu and buttons, drawn for this site.
const PATHS = {
  today: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z',
  practice: 'M5 19l1-4L16 5l3 3L9 18zM14 7l3 3',
  review: 'M5 12a7 7 0 1 0 2.5-5.4M5 4v4h4',
  plan: 'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4',
  progress: 'M5 20V11M12 20V4M19 20v-6',
  tutor: 'M4 5h16v11H11l-5 4v-4H4z',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  across: 'M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4',
  hide: 'M6 6l12 12M18 6 6 18',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  dark: 'M19 14.5A8 8 0 0 1 9.5 5a8 8 0 1 0 9.5 9.5z',
  light: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M19 5l-1.4 1.4M6.4 17.6 5 19',
};

export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', PATHS[name]);
  svg.append(path);
  return svg;
}
