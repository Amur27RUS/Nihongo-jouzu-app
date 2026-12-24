import { PREF } from '../core/storage.js';

const systemTheme = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const root = document.documentElement;
  if (PREF.theme === 'light' || PREF.theme === 'dark') root.dataset.theme = PREF.theme;
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root)
    .getPropertyValue('--bg')
    .trim();
}
function theme() {
  return document.documentElement.dataset.theme || (systemTheme.matches ? 'dark' : 'light');
}
export { theme, applyTheme, systemTheme };
