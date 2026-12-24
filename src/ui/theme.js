import { PREF, setPreference } from '../core/storage.js';
import { $ } from './dom.js';

const systemTheme = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const root = document.documentElement;
  if (PREF.theme === 'light' || PREF.theme === 'dark') root.dataset.theme = PREF.theme;
  const theme = root.dataset.theme || (systemTheme.matches ? 'dark' : 'light');
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root)
    .getPropertyValue('--bg')
    .trim();
  document.querySelectorAll('#themeList button').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.choice === theme));
  });
}
applyTheme();
systemTheme.addEventListener('change', applyTheme);
$('themeList').onclick = (event) => {
  const button = event.target.closest('button[data-choice]');
  if (!button) return;
  setPreference('theme', button.dataset.choice);
  applyTheme();
};
