import { state } from './store.js';

const system = matchMedia('(prefers-color-scheme: dark)');
export const isDark = () => (state.settings.theme === 'auto' ? system.matches : state.settings.theme === 'dark');

// The styles are dark unless the page is marked light, so there is no white flash while it opens.
export function applyTheme() {
  document.documentElement.dataset.theme = isDark() ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]').content = isDark() ? '#070708' : '#efeeeb';
}
system.addEventListener('change', applyTheme);
