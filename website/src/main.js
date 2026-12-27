// Starts the app: loads saved data, draws the frame, and shows the page the address asks for.
import '@fontsource-variable/atkinson-hyperlegible-next';
import '@fontsource-variable/bodoni-moda';
import '@fontsource-variable/literata';
import 'katex/dist/katex.min.css';
import './styles.css';
import { initTutor, onTutorChange, tutor } from './ai/tutor.js';
import { h } from './lib/dom.js';
import { loadBank, loadState, saveSetting } from './lib/store.js';
import { applyTheme, isDark } from './lib/theme.js';
import { watchForUpdates } from './lib/updates.js';
import { icon } from './ui/icons.js';
import { phaseLabel } from './ui/model-card.js';
import { rail } from './ui/rail.js';
import { rose } from './ui/rose.js';
import { planPage } from './pages/plan.js';
import { practicePage } from './pages/practice.js';
import { progressPage } from './pages/progress.js';
import { reviewPage } from './pages/review.js';
import { sessionPage } from './pages/session.js';
import { settingsPage } from './pages/settings.js';
import { todayPage } from './pages/today.js';
import { tutorPage } from './pages/tutor.js';

const PAGES = {
  today: { label: 'Today', render: todayPage },
  practice: { label: 'Practice', render: practicePage },
  review: { label: 'Review', render: reviewPage },
  plan: { label: 'Plan', render: planPage },
  progress: { label: 'Progress', render: progressPage },
  tutor: { label: 'Tutor', render: tutorPage, wide: true },
  settings: { label: 'Settings', render: settingsPage, hidden: true },
  session: { label: 'Practice set', render: sessionPage, hidden: true, parent: 'practice', wide: true },
};

const root = document.getElementById('app');

function frame() {
  const links = Object.entries(PAGES).filter(([, p]) => !p.hidden).map(([name, p]) =>
    h('a.nav-link', { href: `#/${name}`, 'data-page': name }, icon(name), p.label));
  const status = h('a.model-status', { href: '#/settings' });
  const drawStatus = () => {
    status.replaceChildren(h('span.status-title', 'Settings'), h('span.status-text', phaseLabel(tutor)));
    status.dataset.phase = tutor.phase;
  };
  const theme = h('button.theme-switch', {
    onclick: async () => {
      await saveSetting('theme', isDark() ? 'light' : 'dark');
      applyTheme();
      dispatchEvent(new Event('sat:refresh')); // Settings shows the choice too
      theme.focus();
    },
  });
  drawTheme = () => theme.replaceChildren(icon(isDark() ? 'light' : 'dark'), h('span', isDark() ? 'Light theme' : 'Dark theme'));
  onTutorChange(drawStatus);
  drawStatus();
  root.replaceChildren(
    h('a.skip-link', { href: '#main', onclick: (e) => (e.preventDefault(), document.getElementById('main').focus()) }, 'Skip to content'),
    h('header.side', h('a.brand', { href: '#/today' }, rose(), 'SAT Coach'), h('nav', { 'aria-label': 'Main' }, links), h('div.side-foot', theme, status)),
    h('main', { id: 'main', tabindex: '-1' }),
    h('aside.rail', { 'aria-label': 'Your progress' }),
  );
}

let cleanup;
let drawTheme;
function show() {
  const [, name = 'today', ...params] = location.hash.split('/');
  const page = PAGES[name] ?? PAGES.today;
  cleanup?.();
  cleanup = null;
  const main = document.getElementById('main');
  main.replaceChildren();
  main.className = `page-${PAGES[name] ? name : 'today'}`;
  // A page draws itself into `main` and may return a function to run when the student leaves.
  cleanup = page.render(main, params) ?? null;
  drawTheme();
  // Pages that need the room, such as a practice set, go without the side panel.
  root.classList.toggle('no-rail', Boolean(page.wide));
  document.querySelector('.rail').replaceChildren(page.wide ? '' : rail());
  document.title = `${page.label} | SAT Coach`;
  for (const link of document.querySelectorAll('.nav-link')) {
    if (link.dataset.page === (page.parent ?? name)) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  scrollTo(0, 0);
}

function fatal(error) {
  root.replaceChildren(
    h('div.fatal', h('h1', 'SAT Coach couldn’t open'), h('p', error.message),
      h('p', 'Reload the page. If you are in a private window, open the site in a normal one, because private windows can block saving.'),
      h('button.primary', { onclick: () => location.reload() }, 'Reload')),
  );
}

try {
  await Promise.all([loadState(), loadBank()]);
  applyTheme();
  frame();
  addEventListener('hashchange', show);
  addEventListener('sat:refresh', show);
  if (!location.hash) history.replaceState(null, '', '#/today');
  show();
  initTutor();
} catch (error) {
  fatal(error);
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  watchForUpdates();
}
