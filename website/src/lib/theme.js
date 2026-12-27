import { state } from './store.js';

const system = matchMedia('(prefers-color-scheme: dark)');
export const isDark = () => (state.settings.theme === 'auto' ? system.matches : state.settings.theme === 'dark');

export function applyTheme() {
  if (state.settings.theme === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = state.settings.theme;
}
