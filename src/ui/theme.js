import { PREF } from '../core/storage.js';

const systemTheme = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const root = document.documentElement;
  root.dataset.theme = theme();
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root)
    .getPropertyValue('--bg')
    .trim();
}
function theme() {
  if (PREF.theme === 'light' || PREF.theme === 'dark') return PREF.theme;
  return systemTheme.matches ? 'dark' : 'light';
}
export { theme, applyTheme, systemTheme };
